// ============================================
// OMAgeddon — Böden der Räume von Omas Haus
// ============================================
// Bewusst dunkel und ruhig: Figuren, Gegner und Schüsse müssen sich abheben. Die türkisen Leitungen gehören zu
// ALLY und werden von Raum zu Raum mehr.

import { ROOMS, type RoomId } from "@/lib/omageddon/data";
import { carpentry, lanCellar, pitch } from "./lan";
import { RUG_LOGO } from "./rug-logo";
import { blur, circle, ellipse, linear, radial, range, rect } from "./svg";

export const GROUND_MARGIN = 130;
/** Farbe des Lichts um die Figur je Raum */
export const ROOM_LIGHT: Record<RoomId, number> = { wohnzimmer: 0xffc890, kueche: 0x9ad8ff, garten: 0xb8f0a0, keller: 0x86b8ff, reisebus: 0xffc4e0, raststaette: 0xffd8a0, kurpark: 0xc8f0b8, verkaufssaal: 0xffc8a0, lankeller: 0x9ab0ff, bolzplatz: 0xd0f0a8, schreinerei: 0xffd8a0 };

type Rnd = () => number;
const doily = (cx: number, cy: number, r: number, c: string[]) => {
  const petals = (at: number, n: number, size: number, col: string) => range(n).map((i) => {
    const a = (i / n) * Math.PI * 2;
    return circle(+(cx + Math.cos(a) * at).toFixed(1), +(cy + Math.sin(a) * at).toFixed(1), size, col, 'stroke="#120d18" stroke-width="3"');
  }).join("");
  return circle(cx, cy + 6, r * 1.12, "#05060e", 'opacity=".45" filter="url(#f9)"') + petals(r, 36, r * 0.094, c[0]) + circle(cx, cy, r, c[1]) + petals(r * 0.85, 32, r * 0.056, c[0])
    + circle(cx, cy, r * 0.76, c[2]) + petals(r * 0.64, 26, r * 0.054, c[3]) + circle(cx, cy, r * 0.54, c[1]) + petals(r * 0.41, 18, r * 0.053, c[0]) + circle(cx, cy, r * 0.31, c[2]) + petals(r * 0.18, 10, r * 0.049, c[3])
    + [1, 0.76, 0.54, 0.31].map((k) => circle(cx, cy, r * k - 5, "none", 'stroke="#f0dfe8" stroke-width="2.5" stroke-dasharray="7 7" opacity=".28"')).join("");
};

/** ALLYs Leitungen */
function traces(w: number, h: number, rnd: Rnd, n: number): string {
  let d = "", dots = "";
  for (let i = 0; i < n; i++) {
    const x = 40 + rnd() * (w - 260), y = 60 + rnd() * (h - 120), len = 40 + rnd() * 90, b = rnd() < 0.5 ? -26 : 26;
    d += `M${x.toFixed()} ${y.toFixed()}h${len.toFixed()}l26 ${b}h${(20 + rnd() * 60).toFixed()}`;
    dots += circle(+x.toFixed(), +y.toFixed(), 13, "#2dd4bf", 'opacity=".25" filter="url(#f5)"') + circle(+x.toFixed(), +y.toFixed(), 5, "#2dd4bf", 'opacity=".6"');
  }
  return `<path d="${d}" fill="none" stroke="#04060e" stroke-width="7" stroke-linejoin="round" opacity=".6"/><path d="${d}" fill="none" stroke="#2f8f8a" stroke-width="2.6" stroke-linejoin="round" opacity=".75"/>${dots}`;
}

export const RUG_LOGO_SIZE = 286;
/** Mitte des großen Teppichs: Leinen mit gestickter Kordel und dem OMA-Logo */
const rugLogo = (cx: number, cy: number, live: boolean) => circle(cx, cy, 166, "#2c1c30", 'stroke="#120d18" stroke-width="3"')
  + `<g clip-path="url(#rug)" stroke="#fff" stroke-width="1.6" opacity=".045">${range(56).map((i) => `<path d="M${cx - 168} ${cy - 165 + i * 6}h336M${cx - 165 + i * 6} ${cy - 168}v336"/>`).join("")}</g><clipPath id="rug"><circle cx="${cx}" cy="${cy}" r="164"/></clipPath>`
  + circle(cx, cy, 157, "none", 'stroke="#120d18" stroke-width="11"') + circle(cx, cy, 157, "none", 'stroke="#c99a4a" stroke-width="7" stroke-dasharray="9 2.5"') + circle(cx, cy, 157, "none", 'stroke="#f0d090" stroke-width="2" stroke-dasharray="5 6.5" opacity=".7"')
  + ellipse(cx + 3, cy + 5, 138, 138, "#0d0812", 'opacity=".35" filter="url(#f9)"') + (live ? "" : `<image href="${RUG_LOGO}" x="${cx - RUG_LOGO_SIZE / 2}" y="${cy - RUG_LOGO_SIZE / 2}" width="${RUG_LOGO_SIZE}" height="${RUG_LOGO_SIZE}" opacity=".92"/>`);

function livingRoom(w: number, h: number, rnd: Rnd, live: boolean): string {
  // Dielen mit versetzten Fugen
  let planks = "";
  const ph = 55;
  for (let y = 0, row = 0; y < h; y += ph, row++) {
    for (let x = -((row % 3) * 110); x < w; x += 330) {
      planks += rect(x + 1.5, y + 1.5, 327, ph - 3, 3, ["#3d2b33", "#46313a", "#392830", "#412e38"][Math.floor(rnd() * 4)])
        + `<path d="M${x + 16} ${y + 14 + rnd() * 8}q80 ${(rnd() * 10 - 5).toFixed(1)} 150 0t130 2M${x + 30} ${y + 36 + rnd() * 6}q90 ${(rnd() * 8 - 4).toFixed(1)} 240 0" fill="none" stroke="#2a1d25" stroke-width="2" opacity=".8"/><path d="M${x + 4} ${y + 4}h318" stroke="#6b4d58" stroke-width="1.6" opacity=".5"/>`;
    }
  }
  return planks + traces(w, h, rnd, 9) + doily(w / 2, h / 2, 235, ["#8a4a62", "#4a2742", "#1f4450", "#357680"]) + rugLogo(w / 2, h / 2, live) + doily(170, 170, 78, ["#8f86a8", "#554b6e", "#40395a", "#8f86a8"]) + doily(w - 180, h - 170, 86, ["#8f86a8", "#554b6e", "#40395a", "#8f86a8"]);
}

function kitchen(w: number, h: number, rnd: Rnd): string {
  let s = "";
  for (let y = 0; y < h / 100; y++) for (let x = 0; x < w / 100; x++) {
    s += rect(x * 100 + 2, y * 100 + 2, 96, 96, 6, (x + y) % 2 ? "#2c4350" : "#1d2c3a", `opacity="${(0.8 + rnd() * 0.2).toFixed(2)}"`) + `<path d="M${x * 100 + 10} ${y * 100 + 6}H${x * 100 + 88}" stroke="#7fb3c4" stroke-width="1.8" opacity=".28"/>`;
  }
  // Mehl und Krümel
  for (let i = 0; i < 7; i++) s += ellipse(+(rnd() * w).toFixed(), +(rnd() * h).toFixed(), +(40 + rnd() * 50).toFixed(), +(18 + rnd() * 24).toFixed(), "#e8f0f5", 'opacity=".1" filter="url(#f9)"');
  for (let i = 0; i < 70; i++) s += circle(+(rnd() * w).toFixed(), +(rnd() * h).toFixed(), +(2 + rnd() * 3).toFixed(1), rnd() < 0.5 ? "#c99a5b" : "#e8dcc0", 'opacity=".45"');
  return s + traces(w, h, rnd, 14);
}

function garden(w: number, h: number, rnd: Rnd): string {
  let s = rect(0, 0, w, h, 0, "#1f3a2c");
  for (let i = 0; i < 26; i++) s += ellipse(+(rnd() * w).toFixed(), +(rnd() * h).toFixed(), +(70 + rnd() * 120).toFixed(), +(50 + rnd() * 70).toFixed(), rnd() < 0.5 ? "#28492f" : "#183026", 'opacity=".7" filter="url(#f9)"');
  let blades = "", light = "";
  for (let i = 0; i < 620; i++) {
    const x = rnd() * w, y = rnd() * h, k = 7 + rnd() * 8;
    const d = `M${x.toFixed()} ${y.toFixed()}l${(-k * 0.4).toFixed(1)} ${(-k).toFixed(1)}M${x.toFixed()} ${y.toFixed()}l${(k * 0.4).toFixed(1)} ${(-k * 0.9).toFixed(1)}`;
    if (i % 3) blades += d; else light += d;
  }
  s += `<path d="${blades}" stroke="#12241b" stroke-width="3" stroke-linecap="round"/><path d="${light}" stroke="#4d8a52" stroke-width="2.6" stroke-linecap="round" opacity=".7"/>`;
  // Trittsteine quer durch den Garten
  for (let i = 0; i < 13; i++) {
    const x = 70 + i * ((w - 140) / 12), y = h / 2 + Math.sin(i * 0.8) * 70;
    s += ellipse(+x.toFixed(), +(y + 6).toFixed(), 47, 33, "#0c1712") + ellipse(+x.toFixed(), +y.toFixed(), 46, 32, "#4a5563") + ellipse(+(x - 6).toFixed(), +(y - 6).toFixed(), 34, 20, "#5d6978", 'opacity=".7"');
  }
  for (let i = 0; i < 46; i++) {
    const x = +(rnd() * w).toFixed(), y = +(rnd() * h).toFixed();
    s += range(4).map((k) => circle(x + [4, -4, 0, 0][k], y + [0, 0, 4, -4][k], 3.4, "#e9eefc", 'opacity=".55"')).join("") + circle(x, y, 2.6, "#ffcf4a", 'opacity=".8"');
  }
  return s + traces(w, h, rnd, 5);
}

/** Anfang, zwei Stützpunkte und Ende jedes Kabels im Keller */
export const cellarCables = (w: number, h: number): [number, number][][] => [[340, 320], [1160, 320], [340, 800], [1160, 800], [60, 560], [w - 60, 560], [560, h - 30], [960, h - 30]]
  .map(([x, y], i) => [[x, y], [x, y - 120 - i * 12], [w / 2 + (x - w / 2) * 0.5, 260 + i * 26], [w / 2 + (i - 3.5) * 16, 190]]);

function cellar(w: number, h: number, rnd: Rnd): string {
  let s = "";
  for (let y = 0; y < h / 150; y++) for (let x = 0; x < w / 150; x++) {
    s += rect(x * 150 + 2, y * 150 + 2, 146, 146, 4, ["#262a3a", "#2b3042", "#222635"][Math.floor(rnd() * 3)]);
    if (rnd() < 0.3) s += `<path d="M${x * 150 + 20 + rnd() * 60} ${y * 150 + 10}l${(12 + rnd() * 20).toFixed()} 34l-16 26l${(20 + rnd() * 20).toFixed()} 40" fill="none" stroke="#11131e" stroke-width="3" opacity=".9"/>`;
  }
  for (let i = 0; i < 9; i++) s += ellipse(+(rnd() * w).toFixed(), +(rnd() * h).toFixed(), +(60 + rnd() * 70).toFixed(), +(36 + rnd() * 40).toFixed(), "#0c0e18", 'opacity=".4" filter="url(#f9)"');
  // Dicke Kabel laufen alle zu ALLYs Platz oben in der Mitte
  const cols = ["#a23a50", "#2f8f8a", "#7a5cc0", "#b8862e"];
  s += cellarCables(w, h).map(([[x, y], [ax, ay], [bx, by], [ex, ey]], i) => {
    const d = `M${x} ${y}C${ax} ${ay} ${bx} ${by} ${ex} ${ey}`;
    return `<path d="${d}" fill="none" stroke="#070810" stroke-width="19" opacity=".85"/><path d="${d}" fill="none" stroke="${cols[i % 4]}" stroke-width="9" opacity=".6"/><path d="${d}" fill="none" stroke="#fff" stroke-width="2" opacity=".18" transform="translate(-2 -2)"/>`;
  }).join("");
  s += circle(w / 2, 190, 150, "#2dd4bf", 'opacity=".12" filter="url(#f9)"') + circle(w / 2, 190, 112, "#141826", 'stroke="#05060d" stroke-width="8"') + circle(w / 2, 190, 96, "none", 'stroke="#2dd4bf" stroke-width="5" stroke-dasharray="26 14" opacity=".7"') + circle(w / 2, 190, 62, "none", 'stroke="#2dd4bf" stroke-width="3" opacity=".45"');
  return s + traces(w, h, rnd, 26);
}

/** Reisebus, fährt nach rechts: gemusterter Teppich im Gang, Riffelboden unter den Sitzen, Einstiegsleuchten */
function coach(w: number, h: number, rnd: Rnd): string {
  let s = rect(0, 0, w, h, 0, "#231f38"), ribs = "";
  for (let y = 12; y < h; y += 14) ribs += `M0 ${y}H${w}`;
  s += `<path d="${ribs}" stroke="#171426" stroke-width="5"/>`;
  // Schatten unter den Doppelsitzen, damit die Reihen auch auf dem Startbild zu erkennen sind
  for (const x of [270, 590, 910, 1230]) for (const y of [288, 812]) s += rect(x - 62, y - 108, 128, 216, 24, "#0e0c1a", 'opacity=".55"');
  const top = 416, bottom = 684;
  s += rect(0, top, w, bottom - top, 0, "#3a2458") + `<clipPath id="aisle"><rect x="0" y="${top}" width="${w}" height="${bottom - top}"/></clipPath><g clip-path="url(#aisle)">`;
  const cols = ["#8a3a72", "#2f7f86", "#a8662e", "#5a3f9a"];
  for (let i = 0; i < 110; i++) {
    const x = rnd() * w, y = top + rnd() * (bottom - top), c = cols[i % 4], k = 12 + rnd() * 16;
    const d = i % 3 === 0 ? `M${x.toFixed()} ${y.toFixed()}l${k.toFixed()} ${(-k * 0.8).toFixed()}l${k.toFixed()} ${(k * 0.8).toFixed()}l${k.toFixed()} ${(-k * 0.8).toFixed()}` : i % 3 === 1 ? `M${x.toFixed()} ${y.toFixed()}q${k.toFixed()} ${(-k).toFixed()} ${(k * 2).toFixed()} 0` : `M${x.toFixed()} ${y.toFixed()}l${k.toFixed()} ${(k * 0.4).toFixed()}l${(-k * 0.5).toFixed()} ${(k * 0.8).toFixed()}Z`;
    s += `<path d="${d}" fill="none" stroke="${c}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" opacity=".5"/>`;
  }
  s += "</g>";
  for (const y of [top, bottom]) {
    s += rect(0, y - 7, w, 14, 0, "#d8a23a", 'opacity=".55"') + `<path d="M0 ${y}H${w}" stroke="#231f38" stroke-width="14" stroke-dasharray="26 26" opacity=".75"/>`;
    for (let x = 110; x < w; x += 160) s += circle(x, y, 26, "#ffd98a", 'opacity=".22" filter="url(#f9)"') + circle(x, y, 5, "#ffe9b8", 'opacity=".9"');
  }
  // Licht der Fenster fällt schräg herein
  for (let x = 60; x < w; x += 320) s += `<path d="M${x} 0H${x + 190}L${x + 130} 190H${x - 60}Z" fill="#a8d0ff" opacity=".08"/><path d="M${x - 60} ${h - 190}H${x + 130}L${x + 190} ${h}H${x}Z" fill="#a8d0ff" opacity=".08"/>`;
  // Vorn (rechts): Trittstufe zum Fahrer
  return s + rect(w - 56, 0, 56, h, 0, "#14111f", 'opacity=".6"') + `<path d="M${w - 58} 0V${h}" stroke="#d8a23a" stroke-width="6" opacity=".6"/>`;
}

/** Raststätte: Fliesen im Schachbrett, Krümel und Kassenzettel */
function restStop(w: number, h: number, rnd: Rnd): string {
  let s = "";
  const k = 110;
  for (let y = 0; y < h / k; y++) for (let x = 0; x < w / k; x++) {
    s += rect(x * k + 2, y * k + 2, k - 4, k - 4, 5, (x + y) % 2 ? "#4a3a36" : "#2e2a33", `opacity="${(0.8 + rnd() * 0.2).toFixed(2)}"`) + `<path d="M${x * k + 10} ${y * k + 7}H${x * k + k - 12}" stroke="#d8b090" stroke-width="1.8" opacity=".25"/>`
      + ((x + y) % 2 ? `<path d="M${x * k + k / 2} ${y * k + 38}l17 17l-17 17l-17 -17Z" fill="#8a4a34" opacity=".5"/>` : "");
  }
  for (let i = 0; i < 8; i++) s += circle(+(rnd() * w).toFixed(), +(rnd() * h).toFixed(), +(24 + rnd() * 12).toFixed(), "none", 'stroke="#1c100c" stroke-width="5" opacity=".45"');
  for (let i = 0; i < 80; i++) s += circle(+(rnd() * w).toFixed(), +(rnd() * h).toFixed(), +(2 + rnd() * 3).toFixed(1), rnd() < 0.5 ? "#e0b070" : "#f0e0c4", 'opacity=".4"');
  for (let i = 0; i < 9; i++) s += `<g transform="translate(${(60 + rnd() * (w - 120)).toFixed()} ${(60 + rnd() * (h - 120)).toFixed()}) rotate(${(rnd() * 360).toFixed()})" opacity=".5"><path d="M-10 -20H10V20L5 15L0 20L-5 15L-10 20Z" fill="#cfc6bc"/><path d="M-6 -12H6M-6 -5H6M-6 2H2" stroke="#4a4248" stroke-width="2"/></g>`;
  return s;
}

/** Blume von schräg oben: 0 Tulpe, 1 Sonnenhut, 2 Lavendel, 3 Margerite */
function flower(x: number, y: number, kind: number): string {
  const petals = (n: number, at: number, r: number, c: string) => range(n).map((i) => { const a = (i / n) * Math.PI * 2; return circle(+(Math.cos(a) * at).toFixed(1), +(-12 + Math.sin(a) * at * 0.85).toFixed(1), r, c); }).join("");
  const head = [
    `<path d="M-8 -20L-4 -14L0 -22L4 -14L8 -20Q10 -5 0 -4Q-10 -5 -8 -20Z" fill="#c25a74"/><path d="M-4 -13Q0 -20 4 -13Q4 -6 0 -5Q-4 -6 -4 -13Z" fill="#e08a9c"/>`,
    petals(8, 7, 3.8, "#c9963a") + circle(0, -12, 4.5, "#6a3c1e"),
    range(5).map((i) => circle(i % 2 ? 3 : -3, -4 - i * 5, 4.2 - i * 0.4, i % 2 ? "#9a7ad0" : "#7f62b8")).join(""),
    petals(7, 7, 3.8, "#cfd6e4") + circle(0, -12, 4.2, "#d8a83a"),
  ][kind];
  return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><path d="M0 8Q-14 6 -16 -4Q-4 -4 0 8Q4 -4 16 -4Q14 6 0 8Z" fill="#3a7048" stroke="#12241c" stroke-width="2.5" stroke-linejoin="round"/><path d="M0 7V-8" stroke="#3a7048" stroke-width="3"/><g stroke="#141c1c" stroke-width="1.6" stroke-linejoin="round">${head}</g></g>`;
}
/** Parklaterne */
const lantern = (x: number, y: number) => `<g transform="translate(${x} ${y})">${ellipse(0, 24, 20, 7, "#0a1412", 'opacity=".7"')}<path d="M0 24V-16" stroke="#0b0e16" stroke-width="13" stroke-linecap="round"/><path d="M0 24V-16" stroke="#4a5270" stroke-width="5"/>${ellipse(0, 24, 11, 5, "#4a5270", 'stroke="#0b0e16" stroke-width="4"')}${circle(0, -30, 34, "#ffd98a", 'opacity=".35" filter="url(#f9)"')}<path d="M-13 -42H13L9 -16H-9Z" fill="#ffe2a0" stroke="#0b0e16" stroke-width="5" stroke-linejoin="round"/><path d="M-17 -42L0 -56L17 -42Z" fill="#4a5270" stroke="#0b0e16" stroke-width="5" stroke-linejoin="round"/></g>`;

/** Ort und Blickrichtung */
export const PIGEONS = [[262, 352, 1], [318, 372, -1], [1236, 356, -1], [398, 742, -1], [1120, 738, 1], [1182, 752, -1]];

/** Kurpark: gepflegter Rasen in Streifen, Kieswege um den Brunnen, Blumenrabatten, Laternenlicht */
function spaPark(w: number, h: number, rnd: Rnd, live: boolean): string {
  const cx = w / 2, cy = h / 2;
  let s = rect(0, 0, w, h, 0, "#1c3a33");
  for (let x = 0; x < w; x += 150) s += rect(x, 0, 75, h, 0, "#22443a");
  let blades = "";
  for (let i = 0; i < 420; i++) blades += `M${(rnd() * w).toFixed()} ${(rnd() * h).toFixed()}l${(rnd() * 6 - 3).toFixed(1)} ${(-6 - rnd() * 7).toFixed(1)}`;
  s += `<path d="${blades}" stroke="#4f8f66" stroke-width="2.6" stroke-linecap="round" opacity=".55"/>`;
  const path = (c: string, k: number) => `<g fill="none" stroke="${c}"><path d="M0 ${cy}H${w}M${cx} 0V${h}" stroke-width="${120 + k}"/><ellipse cx="${cx}" cy="${cy}" rx="252" ry="236" stroke-width="${176 + k}"/><ellipse cx="${cx}" cy="${cy}" rx="90" ry="80" stroke-width="180"/></g>`;
  s += path("#121d1c", 22) + path("#6d6a5c", 8) + path("#47463f", 0);
  // Kies nur auf den Wegen
  let gravel = "", light = "";
  for (let i = 0; i < 1500; i++) {
    const x = rnd() * w, y = rnd() * h, d = Math.hypot((x - cx) / 252, (y - cy) / 236);
    if (Math.abs(y - cy) > 56 && Math.abs(x - cx) > 56 && Math.abs(d - 1) > 0.32) continue;
    const dot = `M${x.toFixed()} ${y.toFixed()}h.1`;
    if (i % 2) gravel += dot; else light += dot;
  }
  s += `<path d="${gravel}" stroke="#2e2d2a" stroke-width="6" stroke-linecap="round"/><path d="${light}" stroke="#85806c" stroke-width="5" stroke-linecap="round" opacity=".7"/>`;
  // Rabatten: Steinkante, Erde, Blätter und Blüten, hinten zuerst
  for (const [x, y] of [[190, 420], [w - 190, 420], [190, h - 420], [w - 190, h - 420], [480, 120], [w - 480, 120], [480, h - 120], [w - 480, h - 120]]) {
    s += ellipse(x, y + 5, 112, 42, "#0f1c19") + range(30).map((i) => { const a = (i / 30) * Math.PI * 2; return ellipse(+(x + Math.cos(a) * 105).toFixed(), +(y + Math.sin(a) * 36).toFixed(), 11, 7, i % 2 ? "#6d6f72" : "#585b62", 'stroke="#15201e" stroke-width="3"'); }).join("") + ellipse(x, y, 97, 30, "#2a211f");
    const spots = range(13).map((i) => ({ x: x - 78 + (i % 5) * 39 + (i >= 5 && i < 10 ? 19 : 0) - (i >= 5 && i < 10 ? 19.5 : 0) + rnd() * 8 - 4, y: y - 15 + Math.floor(i / 5) * 15 + rnd() * 5, c: Math.floor(rnd() * 4) }));
    // In der letzten Reihe stehen nur drei, mittig
    spots.slice(10).forEach((p, i) => { p.x = x - 38 + i * 38 + rnd() * 8 - 4; });
    s += spots.map((p) => flower(p.x, p.y, p.c)).join("");
  }
  for (const [x, y] of [[80, 80], [w - 80, 80], [80, h - 80], [w - 80, h - 80]]) s += [160, 115, 70].map((r) => circle(x, y, r, "#ffe0a0", 'opacity=".05" filter="url(#f9)"')).join("") + lantern(x, y);
  // Tauben picken Krümel vor den Bänken, im Spiel fliegen sie auf (ambience.ts)
  for (const [x, y, k] of PIGEONS) {
    s += (live ? "" : `<g transform="translate(${x} ${y}) scale(${k} 1)" opacity=".72">${ellipse(0, 11, 20, 5, "#0a1412", 'opacity=".6"')}<path d="M-28 -3L-12 -8Q4 -14 13 -3Q12 9 -3 9Q-15 8 -28 -3Z" fill="#5f6b82" stroke="#10161f" stroke-width="4" stroke-linejoin="round"/><path d="M-20 -3Q-6 -8 4 -2Q-4 5 -20 -3Z" fill="#434d63"/><circle cx="16" cy="-7" r="7" fill="#55806f" stroke="#10161f" stroke-width="3.5"/><path d="M22 -6L30 -2L21 -1Z" fill="#c98a4a"/><circle cx="18" cy="-8" r="1.8" fill="#10161f"/><path d="M-4 9V15M3 9V15" stroke="#a85a5a" stroke-width="2.5"/></g>`)
      + range(4).map((i) => circle(x + k * (34 + i * 7), y + 4 + (i % 2) * 7, 2, "#d8c090", 'opacity=".6"')).join("");
  }
  // Hecke am Rand, offen an den Wegen
  const hedge = (x: number, y: number) => circle(x, y, 27, "#0d1f19") + circle(x, y, 23, "#1f4a30") + circle(x - 6, y - 7, 12, "#2f6640", 'opacity=".8"') + circle(x + 8, y + 5, 3, "#4f8f5a", 'opacity=".8"');
  for (let x = 14; x < w; x += 32) if (Math.abs(x - cx) > 96) s += hedge(x, 4) + hedge(x, h - 4);
  for (let y = 36; y < h - 20; y += 32) if (Math.abs(y - cy) > 96) s += hedge(4, y) + hedge(w - 4, y);
  return s;
}

/** Verkaufssaal: Hotelteppich mit Rauten, vorn (oben) RABATTOs Bühne mit Vorhang und Scheinwerfern */
function salesHall(w: number, h: number, rnd: Rnd): string {
  let s = rect(0, 0, w, h, 0, "#3a1a2c");
  const k = 100;
  for (let y = 0; y <= h / k; y++) for (let x = 0; x <= w / k; x++) {
    s += `<path d="M${x * k} ${y * k - 46}l46 46l-46 46l-46 -46Z" fill="${(x + y) % 2 ? "#4c2236" : "#2e1526"}"/>` + `<path d="M${x * k} ${y * k - 24}l24 24l-24 24l-24 -24Z" fill="none" stroke="#a8763a" stroke-width="4" opacity="${(0.28 + rnd() * 0.12).toFixed(2)}"/>`;
  }
  // Bühne
  const d = 250;
  s += rect(140, -20, w - 280, d + 20, 26, "#0c0714", 'opacity=".6"') + rect(150, -20, w - 300, d, 22, "#5a3a24", 'stroke="#d8a23a" stroke-width="7"');
  for (let y = 60; y < d - 24; y += 30) s += `<path d="M160 ${y}H${w - 160}" stroke="#3a2214" stroke-width="3.5"/>`;
  for (let x = 150; x < w - 150; x += 40) s += `<path d="M${x} -10h40v${50 + ((x / 40) % 2) * 6}q-20 16 -40 0Z" fill="${(x - 150) % 80 ? "#8a1f38" : "#6a142a"}" stroke="#2c0814" stroke-width="3"/>`;
  for (let x = 200; x < w - 160; x += 70) s += circle(x, d - 34, 22, "#ffd98a", 'opacity=".3" filter="url(#f9)"') + circle(x, d - 34, 6, "#fff0c0");
  for (const x of [w / 2 - 330, w / 2, w / 2 + 330]) s += `<path d="M${x - 24} 40L${x - 120} ${d + 170}H${x + 120}L${x + 24} 40Z" fill="#ffe6b0" opacity=".07" filter="url(#f9)"/>`;
  s += ellipse(w / 2, 150, 170, 62, "#ffe6b0", 'opacity=".16" filter="url(#f9)"');
  // Konfetti und Verträge
  for (let i = 0; i < 90; i++) s += rect(+(rnd() * w).toFixed(), +(d + 30 + rnd() * (h - d - 60)).toFixed(), 9, 5, 1, ["#e0a92e", "#e0463c", "#5ff0dc", "#b08ae8"][i % 4], 'opacity=".4"');
  for (let i = 0; i < 9; i++) s += `<g transform="translate(${(60 + rnd() * (w - 120)).toFixed()} ${(d + 60 + rnd() * (h - d - 130)).toFixed()}) rotate(${(rnd() * 360).toFixed()})" opacity=".45"><path d="M-15 -21H15V21H-15Z" fill="#d8cdc0"/><path d="M-10 -14H4M-10 -7H10M-10 -1H10M-10 5H10M-10 13H-2" stroke="#4a3a48" stroke-width="2"/></g>`;
  return s;
}

const ROOM: Record<RoomId, { draw: (w: number, h: number, rnd: Rnd, live: boolean) => string; wall: [string, string]; edge: string; shine: string }> = {
  wohnzimmer: { draw: livingRoom, wall: ["#6a4353", "#26161f"], edge: "#ffb48a", shine: "#ffb07a" },
  kueche: { draw: kitchen, wall: ["#5f8796", "#1d2e38"], edge: "#a8ecff", shine: "#8fd8ff" },
  garten: { draw: garden, wall: ["#7a5636", "#2c1c10"], edge: "#a5e58a", shine: "#c8ff9a" },
  keller: { draw: cellar, wall: ["#39426a", "#171b30"], edge: "#7ff5e6", shine: "#7f94ff" },
  reisebus: { draw: coach, wall: ["#d9dbe6", "#4a5070"], edge: "#ff9ac8", shine: "#ffc0dc" },
  raststaette: { draw: restStop, wall: ["#b8763e", "#3a2014"], edge: "#ffcf8a", shine: "#ffd090" },
  kurpark: { draw: spaPark, wall: ["#5f8a4e", "#1c2e1c"], edge: "#d8f0a0", shine: "#e8ffb0" },
  verkaufssaal: { draw: salesHall, wall: ["#b88a3a", "#3a1a2c"], edge: "#ffd98a", shine: "#ffd0a0" },
  lankeller: { draw: lanCellar, wall: ["#4a4f86", "#161a34"], edge: "#ff8ad8", shine: "#8f8aff" },
  bolzplatz: { draw: pitch, wall: ["#7a8a5e", "#25301c"], edge: "#c8f0a0", shine: "#e8ffb0" },
  schreinerei: { draw: (w, h, rnd) => carpentry(w, h, rnd, ROOMS.schreinerei.belts!), wall: ["#a87648", "#3a2214"], edge: "#ffd08a", shine: "#ffd8a0" },
};

/** `live`: Boden fürs Spiel, ohne das, was sich dort selbst bewegt */
export function groundSvg(room: RoomId, w: number, h: number, live = false): string {
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const m = GROUND_MARGIN, r = ROOM[room];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-m} ${-m} ${w + 2 * m} ${h + 2 * m}" width="${w + 2 * m}" height="${h + 2 * m}"><defs>${blur("f5", 5)}${blur("f9", 9)}`
    + radial("light", 'cx=".5" cy=".5" r=".72"', [[0, `${r.shine}20`], [0.5, "#0a0c1a00"], [1, "#04050dc8"]]) + linear("wall", 'x1="0" y1="0" x2="0" y2="1"', [[0, r.wall[0]], [1, r.wall[1]]]) + "</defs>"
    + rect(-m, -m, w + 2 * m, h + 2 * m, 0, "#06070f") + rect(-34, -34, w + 68, h + 68, 44, "url(#wall)", 'stroke="#05060d" stroke-width="8"')
    + rect(-8, -8, w + 16, h + 16, 26, "none", `stroke="${r.edge}" stroke-width="12" opacity=".4" filter="url(#f9)"`) + rect(0, 0, w, h, 22, "#12162a")
    + `<clipPath id="in"><rect width="${w}" height="${h}" rx="22"/></clipPath><g clip-path="url(#in)">${r.draw(w, h, rnd, live)}${rect(0, 0, w, h, 0, "url(#light)")}</g>`
    + rect(-4, -4, w + 8, h + 8, 25, "none", `stroke="${r.edge}" stroke-width="3.5" opacity=".8"`) + "</svg>";
}
