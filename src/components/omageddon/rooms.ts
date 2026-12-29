// ============================================
// OMAgeddon — Böden der Räume von Omas Haus
// ============================================
// Bewusst dunkel und ruhig: Figuren, Gegner und Schüsse müssen sich abheben. Rasen, Fliesen, Holz und Stoff kommen aus floors.ts.

import { ROOMS, type RoomId } from "@/lib/omageddon/data";
import { blob, braid, clover, concrete, cover, daisies, flagstone, gravelDefs, lawn, planks, tiles, weaveDefs, type Rnd } from "./floors";
import { carpentry, lanCellar, pitch } from "./lan";
import { rugs } from "./rugs";
import { blur, circle, ellipse, linear, radial, range, rect } from "./svg";

export const GROUND_MARGIN = 130;
/** Farbe des Lichts um die Figur je Raum */
export const ROOM_LIGHT: Record<RoomId, number> = { wohnzimmer: 0xffc890, kueche: 0x9ad8ff, garten: 0xb8f0a0, keller: 0x86b8ff, reisebus: 0xffc4e0, raststaette: 0xffd8a0, kurpark: 0xc8f0b8, verkaufssaal: 0xffc8a0, lankeller: 0x9ab0ff, bolzplatz: 0xd0f0a8, schreinerei: 0xffd8a0 };

function livingRoom(w: number, h: number, rnd: Rnd, live: boolean): string {
  return planks(w, h, rnd, { len: 330, high: 55, shift: [0, 110, 220], tones: ["#3f2c34", "#49333c", "#3a2830", "#432f39"], grain: "#23171e", light: "#8a6672" }) + rugs(w, h, live);
}

function kitchen(w: number, h: number, rnd: Rnd): string {
  // Altes Küchenmuster: kleines Kreuz aus Blättern auf jeder zweiten Fliese
  const leaf = range(4).map((i) => `<path d="M0 -4Q9 -14 0 -27Q-9 -14 0 -4Z" transform="rotate(${i * 90})"/>`).join("");
  const motif = `<g fill="#5f93a3" opacity=".3">${leaf}${circle(0, 0, 3.5, "#5f93a3")}</g>`;
  let s = tiles(w, h, rnd, { size: 100, dark: "#1f2f3d", bright: "#2e4653", grout: "#111b25", shine: "#a8dcec", motif });
  // Mehl und Krümel
  for (let i = 0; i < 7; i++) s += ellipse(+(rnd() * w).toFixed(), +(rnd() * h).toFixed(), +(40 + rnd() * 50).toFixed(), +(18 + rnd() * 24).toFixed(), "#e8f0f5", 'opacity=".09" filter="url(#f9)"');
  for (let i = 0; i < 50; i++) s += circle(+(rnd() * w).toFixed(), +(rnd() * h).toFixed(), +(1.5 + rnd() * 2).toFixed(1), rnd() < 0.5 ? "#c99a5b" : "#e8dcc0", 'opacity=".4"');
  return s;
}

function garden(w: number, h: number, rnd: Rnd): string {
  let s = rect(0, 0, w, h, 0, "#1d3729");
  for (let i = 0; i < 26; i++) s += ellipse(+(rnd() * w).toFixed(), +(rnd() * h).toFixed(), +(70 + rnd() * 120).toFixed(), +(50 + rnd() * 70).toFixed(), rnd() < 0.5 ? "#2a4c30" : "#152b22", 'opacity=".7" filter="url(#f9)"');
  s += lawn(w, h, rnd, ["#13261b", "#2f5a38", "#3d7044", "#1f4029"]) + clover(w, h, rnd, 16) + daisies(w, h, rnd, 44);
  // Trittplatten quer durch den Garten
  for (let i = 0; i < 13; i++) s += flagstone(Math.round(70 + i * ((w - 140) / 12)), Math.round(h / 2 + Math.sin(i * 0.8) * 70), 46, 33, i + 1);
  return s;
}

/** Anfang, zwei Stützpunkte und Ende jedes Kabels im Keller */
export const cellarCables = (w: number, h: number): [number, number][][] => [[340, 320], [1160, 320], [340, 800], [1160, 800], [60, 560], [w - 60, 560], [560, h - 30], [960, h - 30]]
  .map(([x, y], i) => [[x, y], [x, y - 120 - i * 12], [w / 2 + (x - w / 2) * 0.5, 260 + i * 26], [w / 2 + (i - 3.5) * 16, 190]]);

function cellar(w: number, h: number, rnd: Rnd): string {
  let s = concrete(w, h, rnd, 150, ["#272b3c", "#2c3144", "#232737"]);
  for (let i = 0; i < 9; i++) s += ellipse(+(rnd() * w).toFixed(), +(rnd() * h).toFixed(), +(60 + rnd() * 70).toFixed(), +(36 + rnd() * 40).toFixed(), "#0c0e18", 'opacity=".4" filter="url(#f9)"');
  // Ringe, wo mal Farbeimer standen
  for (const [x, y, r] of [[250, 610, 26], [1210, 1010, 30], [640, 130, 22]]) s += `<path d="${blob(x, y, r, r * 0.9, r, 0.04)}" fill="none" stroke="#0a0c16" stroke-width="5" opacity=".5" stroke-dasharray="60 8 90 14"/>`;
  // Dicke Kabel laufen alle zu ALLYs Platz oben in der Mitte
  const cols = ["#a23a50", "#2f8f8a", "#7a5cc0", "#b8862e"];
  s += cellarCables(w, h).map(([[x, y], [ax, ay], [bx, by], [ex, ey]], i) => {
    const d = `M${x} ${y}C${ax} ${ay} ${bx} ${by} ${ex} ${ey}`;
    return `<path d="${d}" fill="none" stroke="#070810" stroke-width="19" opacity=".85"/><path d="${d}" fill="none" stroke="${cols[i % 4]}" stroke-width="9" opacity=".6"/><path d="${d}" fill="none" stroke="#fff" stroke-width="2" opacity=".18" transform="translate(-2 -2)"/>`;
  }).join("");
  // Was nicht an einem Fernseher hängt, steckt in einer Bodendose
  s += cellarCables(w, h).slice(4).map(([[x, y]], i) => `<g transform="translate(${x} ${y})">${rect(-27, -20, 54, 46, 7, "#05070f", 'opacity=".6"')}${rect(-25, -24, 50, 44, 6, "#566080", 'stroke="#0a0c16" stroke-width="4"')}${rect(-18, -17, 36, 30, 4, "#2a3048")}${rect(-9, -20, 18, 24, 4, cols[i % 4], 'stroke="#0a0c16" stroke-width="3.5"')}${circle(13, 8, 2.6, "#7ff5e6")}</g>`).join("");
  s += circle(w / 2, 190, 150, "#2dd4bf", 'opacity=".12" filter="url(#f9)"') + circle(w / 2, 190, 112, "#141826", 'stroke="#05060d" stroke-width="8"') + circle(w / 2, 190, 96, "none", 'stroke="#2dd4bf" stroke-width="5" stroke-dasharray="26 14" opacity=".7"') + circle(w / 2, 190, 62, "none", 'stroke="#2dd4bf" stroke-width="3" opacity=".45"');
  return s;
}

/** Reisebus, fährt nach rechts: gemusterter Teppich im Gang, Riffelboden unter den Sitzen, Einstiegsleuchten */
function coach(w: number, h: number, rnd: Rnd): string {
  let s = rect(0, 0, w, h, 0, "#231f38"), ribs = "";
  for (let y = 12; y < h; y += 14) ribs += `M0 ${y}H${w}`;
  s += `<defs>${weaveDefs(rnd)}</defs><path d="${ribs}" stroke="#15121f" stroke-width="5"/><path d="${ribs}" stroke="#4a4468" stroke-width="1.2" opacity=".55" transform="translate(0 3.4)"/>`;
  // Schatten unter den Doppelsitzen, damit die Reihen auch auf dem Startbild zu erkennen sind
  for (const x of [270, 590, 910, 1230]) for (const y of [288, 812]) s += rect(x - 62, y - 108, 128, 216, 24, "#0e0c1a", 'opacity=".55"');
  const top = 416, bottom = 684;
  s += rect(0, top, w, bottom - top, 0, "#3a2458") + `<clipPath id="aisle"><rect x="0" y="${top}" width="${w}" height="${bottom - top}"/></clipPath><g clip-path="url(#aisle)">`;
  // Sitzbezug-Muster der Neunziger als Webkachel, darüber die Fäden
  const cols = ["#9a4180", "#33898f", "#b8722f", "#6a4cb4"], motif = range(16).map((i) => {
    const x = 34 + (i % 4) * 80 + rnd() * 26, y = 26 + Math.floor(i / 4) * 67 + rnd() * 22, k = 13 + rnd() * 9, turn = Math.floor(rnd() * 4) * 45, c = cols[(i * 3 + Math.floor(i / 4)) % 4];
    const d = [`M${-k * 1.5} ${k * 0.4}L${-k * 0.5} ${-k * 0.5}L${k * 0.5} ${k * 0.4}L${k * 1.5} ${-k * 0.5}`, `M${-k} ${k * 0.4}Q0 ${-k * 1.3} ${k} ${k * 0.4}`, `M${-k * 0.8} ${k * 0.6}L0 ${-k * 0.8}L${k * 0.8} ${k * 0.6}Z`][i % 3];
    return `<path d="${d}" transform="translate(${x.toFixed()} ${y.toFixed()}) rotate(${turn})" fill="none" stroke="#1c1030" stroke-width="10" stroke-linejoin="round" opacity=".5"/><path d="${d}" transform="translate(${x.toFixed()} ${y.toFixed()}) rotate(${turn})" fill="none" stroke="${c}" stroke-width="6" stroke-linejoin="round" opacity=".8"/>`;
  }).join("");
  s += `<defs><pattern id="seat90" width="340" height="268" y="${top}" patternUnits="userSpaceOnUse">${motif}</pattern></defs>` + cover("seat90", w, bottom - top, 0, top) + cover("weave", w, bottom - top, 0, top);
  s += "</g>";
  for (const y of [top + 12, bottom - 12]) s += braid(`M0 ${y}H${w}`, 5, "#7a4fc0", "#d8c2ff");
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
  const motif = `<path d="M0 -17L17 0L0 17L-17 0Z" fill="#9a5238" opacity=".5"/><path d="M0 -8L8 0L0 8L-8 0Z" fill="#d89a62" opacity=".35"/>${range(4).map((i) => `<path d="M35 35l-13 0l13 -13Z" fill="#9a5238" opacity=".32" transform="rotate(${i * 90})"/>`).join("")}`;
  let s = tiles(w, h, rnd, { size: 110, dark: "#302b35", bright: "#4b3a36", grout: "#17121a", shine: "#f0cfae", motif });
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
  // Nur der Rasen bekommt Halme, die Wege liegen darüber
  s += lawn(w, h, rnd, ["#142e28", "#33664c", "#2a5743"], 9, 250) + clover(w, h, rnd, 7);
  const path = (c: string, k: number) => `<g fill="none" stroke="${c}"><path d="M0 ${cy}H${w}M${cx} 0V${h}" stroke-width="${120 + k}"/><ellipse cx="${cx}" cy="${cy}" rx="252" ry="236" stroke-width="${176 + k}"/><ellipse cx="${cx}" cy="${cy}" rx="90" ry="80" stroke-width="180"/></g>`;
  s += path("#121d1c", 22) + path("#6d6a5c", 8) + `<defs>${gravelDefs(rnd)}</defs>` + path("url(#gravel)", 0);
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
  const k = 100;
  let s = `<defs>${weaveDefs(rnd)}<g id="lily" fill="#b5803f">${range(4).map((i) => `<path d="M0 -3C6 -8 6 -13 0 -19C-6 -13 -6 -8 0 -3Z" transform="rotate(${i * 90})"/>`).join("")}${circle(0, 0, 2.6, "#e0b46a")}</g></defs>` + rect(0, 0, w, h, 0, "#351828");
  for (let y = 0; y <= h / k; y++) for (let x = 0; x <= w / k; x++) {
    s += `<path d="M${x * k} ${y * k - 47}l47 47l-47 47l-47 -47Z" fill="${(x + y) % 2 ? "#532539" : "#2c1424"}" stroke="#7a4a4a" stroke-width="1.6" stroke-opacity=".5"/><path d="M${x * k} ${y * k - 33}l33 33l-33 33l-33 -33Z" fill="none" stroke="#a8763a" stroke-width="3" opacity=".42"/><use href="#lily" x="${x * k}" y="${y * k}" opacity=".5"/>`;
    if (x < w / k && y < h / k) s += circle(x * k + 50, y * k + 50, 4, "#a8763a", 'opacity=".45"');
  }
  // Bordüre: dunkler Streifen mit Ranke zwischen zwei Kordeln
  const frame = (m: number) => `M${m} ${m}H${w - m}V${h - m}H${m}Z`;
  s += `<path d="${frame(41)}" fill="none" stroke="#231020" stroke-width="42"/>` + range(Math.floor((w - 82) / 47) + 1).map((i) => [41, h - 41].map((y) => `<use href="#lily" x="${41 + i * ((w - 82) / Math.floor((w - 82) / 47))}" y="${y.toFixed()}" opacity=".62"/>`).join("")).join("") + range(Math.floor((h - 82) / 47) - 1).map((i) => [41, w - 41].map((x) => `<use href="#lily" x="${x}" y="${(41 + (i + 1) * ((h - 82) / Math.floor((h - 82) / 47))).toFixed(1)}" opacity=".62"/>`).join("")).join("");
  s += cover("weave", w, h) + braid(frame(20), 5, "#a8763a", "#f0d090") + braid(frame(62), 5, "#a8763a", "#f0d090");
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
