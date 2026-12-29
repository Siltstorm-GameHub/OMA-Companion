// ============================================
// OMAgeddon — LAN-Party, Bolzplatz und Schreinerei: Gegner, Einrichtung und Böden
// ============================================
// Bisher nur in Geschichten aus der Werkstatt zu sehen und nur dann geladen (LAN_SPRITES, renderer.ts).
// Gegner sind rund 100 breit, 0/0 ist die Mitte.

import { anim, blur, circle, ellipse, fill, GOLD, INK, ink, line, linear, mirror, radial, range, rect, sprite, TEAL } from "./svg";

const E = ink(8), T = ink(5);
const wave = (f: number, n = 4) => Math.sin((f / n) * Math.PI * 2);
const both = (s: string) => s + mirror(s);
const BLUR = blur("g", 5);
const SHADOW = (w: number, y = 40) => ellipse(0, y, w, 16, "#05060e", 'opacity=".55" filter="url(#g)"');

// ── Gegner ──

/** Kabelsalat: ein Schuko-Stecker auf Beinchen, die Stifte trägt er als Hörner, das Kabel zieht er hinterher */
function plug(f: number): string {
  const s = [7, 0, -7, 0][f], up = [0, -4, 0, -4][f], w = wave(f) * 5;
  const leg = (x: number, k: number) => line(`M${x} 30L${x + k} 50`, INK, 13) + line(`M${x} 30L${x + k} 50`, "#ff8a2e", 5) + ellipse(x + k + 2, 52, 11, 6, "#ff8a2e", T);
  const cord = `M22 22Q46 34 48 ${12 + w}T66 ${2 - w}`;
  return line(cord, INK, 15) + line(cord, "#ff8a2e", 7) + leg(-13, s) + leg(13, -s) + `<g transform="translate(0 ${up})">`
    // Stifte
    + both(line("M-17 -34V-60", INK, 19) + line("M-17 -34V-59", "#aeb8d0", 11) + line("M-19 -36V-56", "#fff", 3, 'opacity=".9"'))
    + fill("M-30 -8H30L24 22Q20 36 0 36Q-20 36 -24 22Z", "url(#body)", E) + line("M-16 25H16M-12 31H12", "#8f98b8", 3)
    // Breiter Kragen mit Schutzkontakten
    + rect(-43, -38, 86, 38, 13, "url(#body)", E) + line("M-32 -30H20", "#fff", 5, 'opacity=".9"') + both(rect(-47, -28, 11, 18, 3, "#ffc04a", T))
    + both(fill("M-29 -23L-6 -15L-9 -3Q-26 -1 -29 -23Z", "#1c2140", ink(3)) + circle(-15, -11, 4, "#8fe8ff")) + fill("M-14 10Q0 3 14 10L10 19Q0 14 -10 19Z", "#1c2140", ink(4))
    + (f % 2 ? line("M-6 -54L-1 -60L1 -50L6 -57", "#8fe8ff", 4) : line("M-6 -58L-2 -52L2 -60L6 -53", "#e0faff", 4)) + "</g>";
}
const PLUG_DEFS = linear("body", 'x1="0" y1="0" x2=".5" y2="1"', [[0, "#ffffff"], [0.5, "#cfd6ea"], [1, "#7e88ab"]]);

/** Offenes Mikro: ein Gaming-Headset, aus dem Hintergrund bellt der Hund durchs Mikro */
function headset(f: number, bark: boolean): string {
  const w = wave(f) * 3, jaw = bark ? 15 : 3 + Math.abs(w), ear = bark ? -9 : w;
  const cup = `<g transform="translate(-46 ${2 + w * 0.5})">${ellipse(0, 0, 19, 27, "#20264a", E)}${ellipse(-3, 0, 11, 18, "url(#led)", T)}${line("M-8 -10Q-10 0 -7 9", "#fff", 3, 'opacity=".7"')}</g>`;
  const dog = fill(`M-24 ${-24 + ear}Q-40 ${-26 + ear} -36 ${4 + ear}Q-28 ${10 + ear} -20 -6Z`, "#6a3f22", T) + mirror(fill(`M-24 ${-24 - ear}Q-40 ${-26 - ear} -36 ${4 - ear}Q-28 ${10 - ear} -20 -6Z`, "#6a3f22", T))
    + ellipse(0, -4, 28, 29, "url(#fur)", E) + fill("M8 -31Q28 -26 26 -4Q12 -4 6 -14Z", "#6a3f22")
    + fill(`M-16 12Q0 6 16 12L13 ${20 + jaw}Q0 ${30 + jaw} -13 ${20 + jaw}Z`, "#4a0f1c", ink(4)) + (bark ? fill(`M-8 ${19 + jaw}Q0 ${12 + jaw} 8 ${19 + jaw}Q0 ${28 + jaw} -8 ${19 + jaw}Z`, "#ff7a8c") : "") + fill("M-11 12L-7 20L-3 11ZM11 12L7 20L3 11Z", "#fff")
    + ellipse(0, 8, 18, 11, "#f3dcb8", ink(3.5)) + ellipse(0, 1, 8, 5.5, INK) + circle(-3, -1, 1.8, "#fff")
    + both(circle(-11, -13, 7, "#fff", ink(3)) + circle(-9, -12, 3.4, INK)) + (bark ? both(line("M-20 -25L-6 -20", INK, 5)) : "");
  const mic = "M-46 24Q-44 52 -10 50";
  return SHADOW(40, 50) + dog + line("M-46 -4Q-48 -58 0 -58Q48 -58 46 -4", INK, 20) + line("M-46 -4Q-48 -58 0 -58Q48 -58 46 -4", "#343c6e", 11) + line("M-34 -38Q-20 -56 6 -56", "#aeb8f0", 4, 'opacity=".8"')
    + cup + mirror(cup) + line(mic, INK, 11) + line(mic, "#8e98c8", 4) + ellipse(-6, 50, 11, 8, "#20264a", T) + `<g opacity=".9" filter="url(#g)">${circle(-6, 50, 5, "#ff3d4f")}</g>` + circle(-6, 50, 3.5, "#ff8a94");
}
const HEADSET_DEFS = BLUR + radial("fur", 'cx=".4" cy=".25" r=".9"', [[0, "#e8b878"], [0.6, "#b87a3e"], [1, "#6a3f1c"]]) + linear("led", 'x1="0" y1="0" x2="0" y2="1"', [[0, "#ff5cc8"], [0.5, "#8b5cf6"], [1, "#2dd4bf"]]);

const TENT = "M-60 40L0 -52L60 40Z";
/** Camper: ein Tarnzelt. Zu sieht man nur zwei Augen im Dunkeln, offen schaut ein Fernglas mit Mütze heraus */
function camper(f: number, out: boolean): string {
  const s = wave(f) * 1.6;
  const spots = `<clipPath id="tt"><path d="${TENT}"/></clipPath><g clip-path="url(#tt)">${[[-34, 22, 17, 10], [-10, -22, 13, 9], [30, 4, 16, 9], [44, 34, 15, 8], [-52, 38, 12, 7], [10, 30, 9, 6]].map(([x, y, a, b], i) => ellipse(x, y, a, b, i % 2 ? "#33502c" : "#8f9a52", 'opacity=".9"')).join("")}</g>`;
  const flag = line("M0 -50V-72", INK, 8) + line("M0 -50V-72", "#c98544", 3.5) + fill(`M1 -73Q14 ${-78 + s} 25 -71L20 -64L25 -57Q13 ${-62 + s} 1 -58Z`, "#ff5c6c", ink(4));
  const pegs = both(line("M-52 34L-74 44", "#d8c8a0", 3.5) + line("M-74 38V50", INK, 8) + line("M-74 39V48", "#aeb6c8", 3.5));
  const base = SHADOW(68) + pegs + flag + fill(TENT, "url(#tent)", E) + spots + line("M-50 30L-4 -40", "#e6f0b8", 4, 'opacity=".6"');
  if (!out) return base + fill("M0 -18L-15 38H15Z", "#0c140e", ink(4)) + line("M0 -18V38", "#8f9a52", 4) + (f === 2 ? "" : both(ellipse(-6, 16, 2.6, 3.6, "#ffe45c"))) + fill("M-24 40Q0 30 24 40Z", "#33502c", ink(4));
  // Zeltbahnen zurückgeschlagen
  return base + fill("M0 -30L-32 38H32Z", "#0c140e", ink(4)) + both(fill("M0 -32L-34 39H-46Q-38 4 -20 -10Z", "#a8b468", T))
    + `<g transform="translate(0 ${4 + s})">${ellipse(0, 16, 21, 20, "#7a9a5a", E)}${fill("M-25 6Q-22 -18 0 -18Q22 -18 25 6Q0 -4 -25 6Z", "#33502c", T)}${circle(0, -18, 5, "#8f9a52", ink(3))}`
    + `${both(circle(-11, 13, 11.5, "#1c2238", T) + circle(-11, 13, 7.5, "url(#lens)") + line("M-15 9Q-12 6 -9 7", "#fff", 2.5))}${line("M-3 13H3", INK, 7)}${line("M-7 29Q0 25 7 29", INK, 4)}</g>`;
}
const CAMPER_DEFS = BLUR + linear("tent", 'x1="0" y1="0" x2=".8" y2="1"', [[0, "#b4c070"], [0.5, "#5f7a3c"], [1, "#24381e"]]) + radial("lens", 'cx=".4" cy=".35" r=".7"', [[0, "#ffd0d6"], [0.5, "#ff3d4f"], [1, "#7a0f1c"]]);

/** Update: ein Fenster auf Beinchen, das sich nicht wegklicken lässt. Der Balken selbst kommt vom Renderer dazu */
function update(f: number): string {
  const s = [6, 0, -6, 0][f], up = [0, -3, 0, -3][f];
  const leg = (x: number, k: number) => line(`M${x} 34L${x + k} 50`, INK, 13) + line(`M${x} 34L${x + k} 50`, "#8ea6d8", 5) + ellipse(x + k + 2, 52, 11, 6, "#e8eefc", T);
  const dots = range(8).map((i) => { const a = (i / 8) * Math.PI * 2 + f * 0.4; return circle(+(Math.cos(a) * 15).toFixed(1), +(-2 + Math.sin(a) * 15).toFixed(1), 1.8 + i * 0.35, TEAL, `opacity="${(0.25 + i * 0.1).toFixed(2)}"`); }).join("");
  return leg(-20, s) + leg(20, -s) + `<g transform="translate(0 ${up})">` + rect(-50, -46, 100, 82, 10, "url(#win)", E) + `<path d="M-46 -26V-37Q-46 -42 -41 -42H41Q46 -42 46 -37V-26Z" fill="#2f62d8"/>` + line("M-46 -25H46", INK, 4)
    + circle(-37, -34, 3, "#fff") + circle(-27, -34, 3, "#fff", 'opacity=".6"') + rect(27, -40, 14, 11, 3, "#5a6484", ink(2.5)) + line("M31 -37L37 -32M37 -37L31 -32", "#aab4d0", 2)
    + dots + both(fill("M-34 -14L-19 -8L-21 3Q-33 4 -34 -14Z", INK) + circle(-26, -4, 2.6, "#8ff5e4")) + fill("M-6 4Q0 1 6 4L4 9Q0 7 -4 9Z", INK)
    + rect(-40, 15, 80, 13, 5, "#1c2440", ink(3.5)) + "</g>";
}
const UPDATE_DEFS = linear("win", 'x1="0" y1="0" x2="0" y2="1"', [[0, "#f6f9ff"], [0.6, "#cbd8f4"], [1, "#8ea6d8"]]);

// ── Einrichtung ──

/** Tischreihe mit drei Rechnern, von hinten beleuchtet. 0/0 ist die Mitte der Platte */
function desk(f: number): string {
  const screen = (x: number, i: number) => {
    const c = [["#2dd4bf", "#0f3a44"], ["#8b5cf6", "#24124a"], ["#5b9bff", "#12244e"]][i], y = -68;
    const shows = [
      range(3).map((k) => rect(x - 26, y + 10 + k * 8, 14 + ((k * 13 + f * 5) % 26), 3.6, 1.5, c[0])).join(""),
      circle(x, y + 19, 9, c[0], 'opacity=".9"') + line(`M${x - 24 + f * 3} ${y + 29}H${x + 14}`, "#ffd04a", 3.5) + line(`M${x - 15} ${y + 19}H${x - 11}M${x + 11} ${y + 19}H${x + 15}`, "#fff", 2.5),
      fill(`M${x - 28} ${y + 31}L${x - 12} ${y + 14 + (f % 2) * 3}L${x} ${y + 23}L${x + 14} ${y + 9}L${x + 28} ${y + 31}Z`, c[0], 'opacity=".85"'),
    ][i];
    return ellipse(x, -26, 50, 15, c[0], 'opacity=".22" filter="url(#g)"') + line(`M${x} -30V-16`, INK, 12) + rect(x - 17, -21, 34, 8, 4, "#2b3152", ink(4)) + rect(x - 36, y, 72, 42, 5, "#20264a", T) + rect(x - 31, y + 5, 62, 31, 2, c[1]) + shows;
  };
  const keys = (x: number) => rect(x - 27, 0, 42, 13, 3, "#1c2140", ink(3.5)) + line(`M${x - 22} 4.5H${x + 10}M${x - 22} 9H${x + 10}`, "#ff5cc8", 1.8, 'stroke-dasharray="4 3" opacity=".9"') + ellipse(x + 25, 7, 6, 7.5, "#d8def0", ink(3));
  return SHADOW(166, 42) + rect(-168, -30, 336, 58, 10, "url(#wood)", E) + line("M-158 -20H158", "#e8b98a", 4, 'opacity=".5"') + fill("M-164 26H164V44Q164 50 158 50H-158Q-164 50 -164 44Z", "#2a1a1c", T)
    + range(3).map((i) => { const x = -108 + i * 108; return rect(x - 16, 30, 32, 15, 3, "#14182c", ink(3)) + rect(x - 11, 34, 9, 4, 1, i === f % 3 ? "#7ff5e4" : "#2f6a72") + circle(x + 9, 37, 2.4, "#ff5c6c"); }).join("")
    + screen(-108, 0) + screen(0, 1) + screen(108, 2) + keys(-108) + keys(0) + keys(108)
    // Was auf keinem LAN-Tisch fehlt
    + rect(-62, -14, 15, 24, 4, "#3ecb6a", ink(4)) + line("M-59 -4H-50", "#eaffd0", 4) + fill("M46 -10L74 -16L70 8L50 10Z", "#ff8a3c", ink(4)) + circle(60, -2, 5, "#ffd98a");
}
const DESK_DEFS = BLUR + linear("wood", 'x1="0" y1="0" x2="0" y2="1"', [[0, "#a06a48"], [1, "#5c3426"]]);

/** Kleinholz’ Hobelbank mit Schraubstock, Hobel und einem halben Zwergenhaus */
const WORKBENCH = SHADOW(142, 44) + both(rect(-122, 12, 20, 38, 4, "#6a3f22", T)) + rect(-138, -34, 276, 58, 8, "url(#beech)", E) + line("M-128 -24H128M-112 -8Q-40 -14 30 -7T120 -9M-120 8Q-20 2 60 9T126 7", "#8a5428", 3, 'opacity=".6"')
  + rect(-154, -26, 26, 40, 5, "#5b6684", T) + line("M-164 -20V8", INK, 9) + line("M-164 -19V7", "#c9d0e2", 4)
  + fill("M-92 -22H-34Q-26 -22 -26 -10V0H-98V-12Q-98 -22 -92 -22Z", "#c98544", T) + fill("M-68 -22L-58 -40H-48L-54 -22Z", "#c9d0e2", ink(4)) + ellipse(-86, -25, 7, 9, "#7a4a22", ink(4)) + line("M-26 -4Q-12 -14 -8 -2Q-6 8 -16 5Q-20 0 -14 -2", "#ffe0a8", 4)
  + rect(28, -36, 54, 32, 2, "#d9a868", T) + fill("M20 -34L55 -62L90 -34Z", "#c9413c", T) + rect(48, -24, 14, 20, 2, "#5c3426", ink(3)) + circle(58, -14, 1.8, GOLD)
  + line("M104 -14L126 -28", INK, 11) + line("M104 -14L122 -26", "#c98544", 5) + fill("M112 -36L128 -44L138 -28L124 -20Z", "#8a94b0", ink(4));

/** Bretterstapel */
const LUMBER = SHADOW(84, 46) + range(4).map((i) => {
  const y = 24 - i * 22, x = [0, 5, -4, 2][i];
  return rect(x - 76, y, 152, 20, 4, ["#b8783e", "#d29a5a", "#a8683a", "#c88a4c"][i], T) + line(`M${x - 60} ${y + 7}Q${x - 10} ${y + 3} ${x + 58} ${y + 8}`, "#7a4a22", 2.5, 'opacity=".7"') + ellipse(x + 64, y + 10, 6, 7, "#e8c08a", ink(2.5)) + circle(x + 64, y + 10, 2.4, "#a8683a");
}).join("") + line("M-46 -44V44M46 -44V44", INK, 9) + line("M-46 -43V43M46 -43V43", "#3f8f8a", 4);

/** Der große Ball: geflickt, mit Kinderschrift */
const BALL = circle(0, 0, 100, "url(#leather)", ink(9)) + `<clipPath id="bl"><circle r="96"/></clipPath><g clip-path="url(#bl)">${fill("M0 -34L32 -10L20 28H-20L-32 -10Z", "#2b3152", T)}${range(5).map((i) => `<g transform="rotate(${i * 72})">${line("M0 -34V-70", INK, 5)}${fill("M0 -72L34 -98L20 -130H-20L-34 -98Z", "#2b3152", T)}</g>`).join("")}`
  + `<g transform="translate(-46 42) rotate(20)">${rect(-17, -14, 34, 28, 4, "#ff8a5c", ink(4))}${line("M-12 -9L-8 -5M12 -9L8 -5M-12 9L-8 5M12 9L8 5", "#fff", 3)}</g></g>`;
const BALL_DEFS = radial("leather", 'cx=".36" cy=".3" r=".85"', [[0, "#ffffff"], [0.55, "#dfe4f0"], [1, "#8e98b4"]]);

const WALL: [number, number, number, number] = [-150, -46, 300, 92];
/** Sicherungskasten im LAN-Keller: Eine Sicherung ist rausgeflogen */
const fuses = (f: number) => rect(-104, -40, 208, 80, 7, "#6e7898", T) + rect(-94, -31, 188, 62, 4, "#2a3152", ink(3))
  + range(7).map((i) => rect(-85 + i * 25, -21, 18, 30, 3, "#dfe5f5", ink(3)) + rect(-80 + i * 25, i === 4 && f ? -4 : -17, 8, 11, 2, i === 4 && f ? "#ff3d4f" : "#2b3152")).join("") + range(7).map((i) => circle(-76 + i * 25, 19, 3.4, i === 4 && f ? "#ff3d4f" : "#5fe08a")).join("")
  + fill("M112 -34L148 -30L145 4L110 0Z", "#ffe45c", ink(3)) + line("M118 -23L139 -21M117 -14L134 -12", "#5a4a10", 3);
/** Werkzeugwand der Schreinerei */
const TOOLS = rect(-146, -42, 292, 84, 5, "#7a5030", T) + range(28).map((i) => circle(-130 + (i % 14) * 20, i < 14 ? -30 : 30, 1.8, "#3a2214")).join("")
  + fill("M-128 -14L-66 -22L-62 -8L-126 4Z", "#c9d0e2", ink(3)) + rect(-68, -30, 24, 26, 6, "#c9413c", ink(3)) + line("M-20 26V-10", INK, 11) + line("M-20 25V-10", "#d9a868", 5) + rect(-38, -28, 36, 17, 4, "#8a94b0", ink(3))
  + line("M22 -28V8M42 -28V14M60 -28V4", INK, 9) + line("M22 -28V8M42 -28V14M60 -28V4", "#c9d0e2", 4) + [22, 42, 60].map((x, i) => rect(x - 5, [8, 14, 4][i], 10, 18, 4, ["#ffb13d", "#2dd4bf", "#ff5c6c"][i], ink(3))).join("")
  + circle(108, -2, 25, "none", 'stroke="#07070d" stroke-width="12"') + circle(108, -2, 25, "none", 'stroke="#ffd04a" stroke-width="6"') + circle(108, -2, 5, "#ffd04a");

const small = (body: string) => sprite(ellipse(2, 12, 20, 6, "#05060e", 'opacity=".4"') + body, [-28, -26, 56, 48], 0.85);

export const LAN_SPRITES = {
  plug: anim(range(4).map(plug), [-62, -78, 144, 144], 0.6, PLUG_DEFS),
  headset: anim(range(4).map((f) => headset(f, false)), [-76, -78, 152, 152], 0.66, HEADSET_DEFS),
  headsetBark: anim(range(4).map((f) => headset(f, true)), [-76, -78, 152, 152], 0.66, HEADSET_DEFS),
  camper: anim(range(4).map((f) => camper(f, false)), [-88, -88, 176, 152], 0.78, CAMPER_DEFS),
  camperOut: anim(range(4).map((f) => camper(f, true)), [-88, -88, 176, 152], 0.78, CAMPER_DEFS),
  update: anim(range(4).map(update), [-66, -62, 132, 130], 0.7, UPDATE_DEFS),
  desk: anim(range(3).map(desk), [-184, -80, 368, 150], 1, DESK_DEFS),
  workbench: sprite(WORKBENCH, [-176, -76, 352, 146], 1, BLUR + linear("beech", 'x1="0" y1="0" x2="0" y2="1"', [[0, "#e0ac6c"], [1, "#a8683a"]])),
  lumber: sprite(LUMBER, [-96, -58, 192, 132], 1, BLUR),
  ball: sprite(BALL, [-108, -108, 216, 216], 0.6, BALL_DEFS),
  fuses: anim([fuses(0), fuses(1)], WALL, 1, ""),
  toolWall: sprite(TOOLS, WALL, 1),
  can: small(rect(-14, -9, 28, 18, 5, "#4a9a64", ink(4)) + ellipse(13, 0, 4, 8, "#a8b0c4", ink(3)) + line("M-7 -4L2 4", "#d8f0c8", 3)),
  shaving: small(line("M-14 6Q-16 -10 -2 -10Q10 -9 7 1Q3 8 -4 3Q-6 -2 0 -3M7 1Q12 10 20 6", "#3a2214", 8) + line("M-14 6Q-16 -10 -2 -10Q10 -9 7 1Q3 8 -4 3Q-6 -2 0 -3M7 1Q12 10 20 6", "#c89a5c", 4)),
  /** Dunkelheit beim Stromausfall: in der Mitte (rund 260 weit) ist Licht */
  darkness: sprite(`<rect x="-100" y="-100" width="200" height="200" fill="url(#n)"/>`, [-100, -100, 200, 200], 0.01, radial("n", 'cx=".5" cy=".5" r=".5"', [[0, "#02030c00"], [0.42, "#02030c00"], [0.74, "#02030ce0"], [1, "#02030cf6"]])),
};
/** Brauchen eine weiße Fassung für Treffer */
export const LAN_FLASH = ["plug", "headset", "headsetBark", "camper", "camperOut", "update"] as const;

// ── Böden ──

type Rnd = () => number;

/** LAN-Keller: Teppichfliesen, abgeklebte Kabel zu jedem Tisch, in der Mitte die Mehrfachsteckdose */
export function lanCellar(w: number, h: number, rnd: Rnd): string {
  let s = rect(0, 0, w, h, 0, "#1a1f38");
  for (let y = 0; y < h / 100; y++) for (let x = 0; x < w / 100; x++) {
    s += rect(x * 100 + 1.5, y * 100 + 1.5, 97, 97, 3, ["#22294a", "#1f2543", "#262d50"][Math.floor(rnd() * 3)]) + `<path d="M${x * 100 + 8} ${y * 100 + ((x + y) % 2 ? 25 : 12)}h84M${x * 100 + 8} ${y * 100 + ((x + y) % 2 ? 70 : 58)}h84" stroke="#2f3860" stroke-width="2" opacity=".7"/>`;
  }
  const cx = w / 2, cy = h / 2;
  for (const [x, y, c] of [[390, 330, "#c9762e"], [1110, 330, "#4a9a8f"], [390, 790, "#7a5ac0"], [1110, 790, "#b0485a"]] as const) {
    const side = Math.sign(x - cx), d = `M${cx + side * 46} ${cy}C${cx + side * 170} ${cy + (y > cy ? 90 : -90)} ${x - side * 190} ${cy} ${x} ${y}`;
    s += `<path d="${d}" fill="none" stroke="#0a0d1c" stroke-width="12" opacity=".7"/><path d="${d}" fill="none" stroke="${c}" stroke-width="5" opacity=".75"/>`;
    // Klebeband
    s += `<g transform="translate(${(cx + x) / 2} ${(cy + y) / 2 + (y > cy ? 6 : -6)}) rotate(${side * (y > cy ? 38 : -38)})">${rect(-11, -26, 22, 52, 2, "#5a6484", 'opacity=".75"')}</g>`;
  }
  s += rect(cx - 54, cy - 15, 108, 30, 7, "#4a5478", 'stroke="#0a0d1c" stroke-width="5"') + range(4).map((i) => circle(cx - 36 + i * 24, cy, 8, "#171c34") + circle(cx - 39 + i * 24, cy, 1.6, "#8a94b0") + circle(cx - 33 + i * 24, cy, 1.6, "#8a94b0")).join("");
  // Schlafsack und Pizzakarton: Es ist schon spät
  s += `<g transform="translate(130 550) rotate(-6)" opacity=".85">${rect(-52, -98, 104, 196, 42, "#35557a", 'stroke="#0a0d1c" stroke-width="5"')}${rect(-36, -88, 72, 50, 18, "#8a94b0", 'stroke="#0a0d1c" stroke-width="4"')}<path d="M-46 -26H46M-46 14H46M-46 54H46" stroke="#24405f" stroke-width="4"/></g>`;
  s += `<g transform="translate(${w - 150} 560) rotate(14)" opacity=".85">${rect(-50, -50, 100, 100, 5, "#8a6844", 'stroke="#0a0d1c" stroke-width="5"')}${circle(0, 0, 39, "#a87a3e")}<path d="M0 0L30 -24A39 39 0 0 1 34 18Z" fill="#8a6844"/>${[[-16, -14], [-20, 10], [2, 22], [-2, -26]].map(([x, y]) => circle(x, y, 6, "#8f3a30")).join("")}</g>`;
  for (let i = 0; i < 40; i++) s += circle(+(rnd() * w).toFixed(), +(rnd() * h).toFixed(), +(1.5 + rnd() * 2).toFixed(1), "#a89060", 'opacity=".4"');
  return s;
}

/** Bolzplatz: abgewetzter Rasen, krumme Kreidelinien, links und rechts ein Tor mit geflicktem Netz */
export function pitch(w: number, h: number, rnd: Rnd): string {
  let s = rect(0, 0, w, h, 0, "#234430");
  for (let x = 0; x < w; x += 250) s += rect(x, 0, 125, h, 0, "#274a34");
  const cx = w / 2, cy = h / 2;
  // Kahle Stellen vor den Toren und in der Mitte
  for (const [x, y, a, b] of [[120, cy, 170, 190], [w - 120, cy, 170, 190], [cx, cy, 190, 120]]) s += ellipse(x, y, a, b, "#4a3c2c", 'opacity=".75" filter="url(#f9)"') + ellipse(x + 10, y, a * 0.6, b * 0.6, "#5a4a36", 'opacity=".6" filter="url(#f9)"');
  let dark = "", light = "";
  for (let i = 0; i < 700; i++) {
    const d = `M${(rnd() * w).toFixed()} ${(rnd() * h).toFixed()}l${(rnd() * 6 - 3).toFixed(1)} ${(-6 - rnd() * 8).toFixed(1)}`;
    if (i % 3) dark += d; else light += d;
  }
  s += `<path d="${dark}" stroke="#16301f" stroke-width="3" stroke-linecap="round"/><path d="${light}" stroke="#57925c" stroke-width="2.6" stroke-linecap="round" opacity=".6"/>`;
  const chalk = `M44 40Q${cx} 32 ${w - 44} 42Q${w - 36} ${cy} ${w - 46} ${h - 40}Q${cx} ${h - 32} 42 ${h - 42}Q36 ${cy} 44 40M${cx} 38Q${cx + 5} ${cy} ${cx - 2} ${h - 38}M44 ${cy - 230}H270Q276 ${cy} 268 ${cy + 228}H42M${w - 44} ${cy - 230}H${w - 270}Q${w - 276} ${cy} ${w - 268} ${cy + 228}H${w - 42}`;
  s += `<g fill="none" stroke="#cfe0d0"><path d="${chalk}" stroke-width="8" opacity=".4" stroke-dasharray="150 6 60 3"/><ellipse cx="${cx}" cy="${cy}" rx="150" ry="146" stroke-width="8" opacity=".4" stroke-dasharray="120 5"/></g>` + circle(cx, cy, 9, "#cfe0d0", 'opacity=".5"');
  const goal = `${rect(-60, cy - 128, 92, 256, 6, "#0c1a14", 'opacity=".75"')}<path d="${range(12).map((i) => `M-60 ${cy - 120 + i * 22}L32 ${cy - 132 + i * 22}M-60 ${cy - 132 + i * 22}L32 ${cy - 120 + i * 22}`).join("")}M-34 ${cy - 128}V${cy + 128}M-8 ${cy - 128}V${cy + 128}M16 ${cy - 128}V${cy + 128}" stroke="#b8c8c0" stroke-width="2.4" opacity=".6"/>`
    + `<path d="M-40 ${cy - 128}H34V${cy + 128}H-40" fill="none" stroke="#0a120e" stroke-width="18" stroke-linejoin="round"/><path d="M-40 ${cy - 128}H34V${cy + 128}H-40" fill="none" stroke="#e6ecf2" stroke-width="9" stroke-linejoin="round"/><path d="M34 ${cy - 90}v34M34 ${cy + 30}v34" stroke="#c9413c" stroke-width="9"/>`;
  s += goal + `<g transform="translate(${w} 0) scale(-1 1)">${goal}</g>`;
  // Jacken als Ersatzpfosten und ein Trikot am Rand
  s += `<g transform="translate(330 86) rotate(-12)" opacity=".8"><path d="M-30 -20L-12 -28H12L30 -20L24 0L15 -5V26H-15V-5L-24 0Z" fill="#3f6fb0" stroke="#0c1a14" stroke-width="5" stroke-linejoin="round"/><path d="M0 -27V25" stroke="#2a4a78" stroke-width="4"/></g><g transform="translate(${w - 300} ${h - 80}) rotate(20)" opacity=".8"><path d="M-30 -20L-12 -28H12L30 -20L24 0L15 -5V26H-15V-5L-24 0Z" fill="#b0485a" stroke="#0c1a14" stroke-width="5" stroke-linejoin="round"/><path d="M-6 -4L4 -8V14" fill="none" stroke="#f0dfe8" stroke-width="5"/></g>`;
  return s;
}

/** Schreinerei: helle Dielen voller Sägemehl. `belts` kommt aus den Spielregeln, damit Bild und Wirkung übereinstimmen */
export function carpentry(w: number, h: number, rnd: Rnd, belts: { x: number; y: number; hx: number; hy: number }[]): string {
  let s = "";
  for (let y = 0, row = 0; y < h; y += 69, row++) for (let x = -((row % 2) * 190); x < w; x += 380) {
    s += rect(x + 1.5, y + 1.5, 377, 66, 3, ["#4a3426", "#543b2b", "#463022"][Math.floor(rnd() * 3)]) + `<path d="M${x + 18} ${(y + 18 + rnd() * 8).toFixed(1)}q100 ${(rnd() * 12 - 6).toFixed(1)} 200 0t130 2M${x + 34} ${(y + 44 + rnd() * 8).toFixed(1)}q110 ${(rnd() * 10 - 5).toFixed(1)} 290 0" fill="none" stroke="#33221a" stroke-width="2.4" opacity=".8"/>`;
  }
  for (let i = 0; i < 9; i++) s += ellipse(+(rnd() * w).toFixed(), +(rnd() * h).toFixed(), +(60 + rnd() * 90).toFixed(), +(26 + rnd() * 34).toFixed(), "#d9a868", 'opacity=".16" filter="url(#f9)"');
  let dust = "";
  for (let i = 0; i < 420; i++) dust += `M${(rnd() * w).toFixed()} ${(rnd() * h).toFixed()}h${(1 + rnd() * 5).toFixed(1)}`;
  s += `<path d="${dust}" stroke="#d9b078" stroke-width="3" stroke-linecap="round" opacity=".45"/>`;
  for (const b of belts) {
    const x = b.x - b.hx, y = b.y - b.hy, l = b.hx * 2, t = b.hy * 2;
    s += rect(x - 12, y - 6, l + 24, t + 22, 14, "#120c0c", 'opacity=".6"') + rect(x - 14, y - 12, l + 28, t + 24, 14, "#4a5478", 'stroke="#0c0a12" stroke-width="6"') + rect(x, y, l, t, 6, "#1c1f2e");
    // Gummistreifen und Nieten am Rahmen
    s += `<path d="${range(Math.floor(l / 40)).map((i) => `M${x + 20 + i * 40} ${y + 4}V${y + t - 4}`).join("")}" stroke="#272b3e" stroke-width="5"/>` + range(Math.floor(l / 80) + 1).map((i) => circle(x + i * 80, y - 6, 3, "#aab4cf", 'opacity=".7"') + circle(x + i * 80, y + t + 6, 3, "#aab4cf", 'opacity=".7"')).join("")
      + rect(x - 13, y + 4, 12, t - 8, 5, "#ffb13d", 'opacity=".75"') + rect(x + l + 1, y + 4, 12, t - 8, 5, "#ffb13d", 'opacity=".75"');
  }
  return s;
}
