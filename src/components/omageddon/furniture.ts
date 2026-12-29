// ============================================
// OMAgeddon — Möbel und Garten-Deko, jede Sorte in mehreren Ausführungen
// ============================================
// 0/0 ist die Mitte der Stellfläche aus den Spielregeln (ROOMS in data.ts). Die Ausführungen sehen nur anders aus, im Weg stehen sie gleich.

import type { BlockKind } from "@/lib/omageddon/data";
import { weaveDefs } from "./floors";
import { blur, circle, ellipse, fill, GOLD, INK, ink, line, linear, mirror, radial, range, rect, shade, sprite, type SpriteDef } from "./svg";

const E = ink(6), T = ink(4), S = ink(3);
const both = (s: string) => s + mirror(s);
const at = (x: number, y: number, s: string, r = 0, k = 1) => `<g transform="translate(${x} ${y})${r ? ` rotate(${r})` : ""}${k === 1 ? "" : ` scale(${k})`}">${s}</g>`;
const shadow = (x: number, y: number, rx: number, ry: number) => ellipse(x, y, rx, ry, "#04050c", 'opacity=".55" filter="url(#g)"');
const down = (id: string, a: string, b: string) => linear(id, 'x1="0" y1="0" x2="0" y2="1"', [[0, a], [1, b]]);
const BLUR = blur("g", 5);
/** Fester Zufall zwischen 0 und 1 */
const bit = (n: number) => { const v = Math.sin(n * 78.23 + 4.1) * 43758.5; return v - Math.floor(v); };
const f1 = (v: number) => +v.toFixed(1);

/** Wie viele Ausführungen es gibt; die erste heißt wie das Möbel, die nächsten tragen eine Nummer */
const COUNT = { bed: 2, gnome: 4, stall: 5, table: 6, seat: 8, desk: 4, tv: 4, bench: 4, lumber: 2 } as const;
type Varied = keyof typeof COUNT;
type Name<K extends Varied> = K | `${K}${1 | 2 | 3 | 4 | 5 | 6 | 7}`;
const names = <K extends Varied>(kind: K) => range(COUNT[kind]).map((i) => (i ? `${kind}${i}` : kind) as Name<K>);
export const furniture = <K extends Varied>(kind: K, draw: (i: number) => SpriteDef) => Object.fromEntries(names(kind).map((n, i) => [n, draw(i)])) as Record<Name<K>, SpriteDef>;
/** Ausführung für das `i`-te Möbel im Raum */
export const furnitureName = (kind: BlockKind, i: number) => (kind in COUNT ? names(kind as Varied)[i % COUNT[kind as Varied]] : kind as Exclude<BlockKind, Varied>);

// ── Gartenzwerge ──

const GNOMES = [
  { hat: "#e23146", coat: "#3b78dd", beard: 0 }, { hat: "#3f9a4c", coat: "#d9572f", beard: 1 },
  { hat: "#8a55d0", coat: "#3f9a6a", beard: 1 }, { hat: "#ee8a22", coat: "#23998f", beard: 0 },
];
/** 0 Laterne, 1 Angel, 2 Schaufel, 3 zockt */
function gnome(v: number): string {
  const { hat, coat, beard } = GNOMES[v], skin = "#f3c2a4";
  const arm = (d: string, x: number, y: number) => line(d, INK, 17) + line(d, coat, 10) + circle(x, y, 6.5, skin, S);
  const kit = [
    [circle(42, 16, 17, "#ffd76a", 'opacity=".5" filter="url(#g)"') + line("M36 -2Q42 -14 48 -2", INK, 6) + line("M36 -2Q42 -14 48 -2", "#aeb7cf", 2.5) + rect(33, 3, 18, 22, 4, "#ffe9a0", T) + circle(42, 15, 5, "#ff9a3c") + rect(31, -1, 22, 6, 2, "#6b7490", S) + rect(31, 22, 22, 6, 2, "#6b7490", S), arm("M22 2Q36 4 42 -8", 42, -9) + arm("M-22 4Q-34 12 -28 22", -28, 22)],
    [line("M30 26L46 -70", INK, 8) + line("M30 26L46 -70", "#c98544", 4) + line("M46 -70Q56 -40 52 -6", "#dfe6f5", 1.6) + at(52, 2, fill("M-6 0Q0 -9 6 0L10 -6V8L6 2Q0 10 -6 0Z", "#6fc4e8", S), 80), arm("M22 4Q34 8 34 4", 34, 3) + arm("M-22 4Q-34 12 -28 22", -28, 22)],
    [line("M-38 -28V30", INK, 8) + line("M-38 -28V30", "#c98544", 4) + rect(-46, -34, 16, 7, 3, "#c98544", S) + fill("M-48 26H-28V38Q-38 52 -48 38Z", "#aeb7cf", T) + line("M-43 30V38", "#fff", 2.5), arm("M-22 4Q-36 6 -38 0", -38, 0) + arm("M22 4Q34 12 28 22", 28, 22)],
    ["", arm("M-23 4Q-32 18 -18 24", -18, 25) + arm("M23 4Q32 18 18 24", 18, 25) + fill("M-19 17H19Q29 19 27 33Q22 38 14 30H-14Q-22 38 -27 33Q-29 19 -19 17Z", "#2a2f4a", T) + line("M-13 20V28M-17 24H-9", "#dfe6f5", 3) + circle(10, 26, 2.6, "#ff5c6c") + circle(16, 21, 2.6, "#5ff0dc")],
  ][v];
  const chin = beard ? "M-20 -15Q-27 6 -14 14Q-10 22 -5 14Q0 24 5 14Q10 22 14 14Q27 6 20 -15Q0 -4 -20 -15Z" : "M-20 -15Q-28 8 -10 17Q-6 26 0 27Q6 26 10 17Q28 8 20 -15Q0 -4 -20 -15Z";
  return shadow(0, 43, 38, 10) + both(fill("M-4 30H-22Q-35 42 -26 47H-4Z", "#6e4428", T) + line("M-24 43H-8", "#a87650", 2.5)) + kit[0]
    + fill("M-29 34Q-37 0 -14 -8H14Q37 0 29 34Q0 42 -29 34Z", "url(#coat)", E) + line("M-22 8Q-25 20 -23 30", "#fff", 3, 'opacity=".3"') + fill("M-30 17Q0 25 30 17V25Q0 33 -30 25Z", "#5a3420", S) + rect(-7, 18, 14, 13, 3, GOLD, S) + rect(-3, 22, 6, 5, 1, "#5a3420")
    + (v === 3 ? "" : kit[1])
    + both(circle(-20, -17, 5.5, skin, S)) + ellipse(0, -19, 20, 14, skin, T) + fill(chin, "url(#beard)", T) + line("M-11 -3Q-13 6 -7 12M11 -3Q13 6 7 12M0 1V15", "#aab4cc", 2) + fill("M0 -9Q-9 -14 -17 -6Q-9 0 0 -5Q9 0 17 -6Q9 -14 0 -9Z", "#ffffff", S)
    + both(ellipse(-12, -14, 4, 2.6, "#e8806e", 'opacity=".6"') + circle(-8.5, -18.5, 3.3, INK) + circle(-9.5, -19.7, 1.2, "#fff")) + circle(0, -14, 5.5, "#ea9478", S) + circle(-1.6, -15.6, 1.5, "#ffd9c8")
    + (v === 3 ? kit[1] : "")
    + fill("M-28 -23Q-17 -42 -9 -62Q-3 -82 16 -86Q12 -73 17 -58Q21 -40 28 -23Q0 -37 -28 -23Z", "url(#hat)", E) + line("M-8 -46Q2 -42 9 -47M-3 -62Q4 -59 9 -63", shade(hat, 0.55), 2.5) + line("M-15 -35Q-7 -48 -3 -61", "#fff", 3.5, 'opacity=".5"') + line("M-24 -26Q0 -39 24 -26", shade(hat, 1.45), 2.5, 'opacity=".8"');
}

// ── Blumenbeete ──

const leaf = (x: number, y: number, r: number, c: string, k = 1) => at(x, y, `<path d="M0 0Q-9 -9 0 -26Q9 -9 0 0Z" fill="${c}" stroke="#0f2417" stroke-width="2"/><path d="M0 -2V-20" stroke="#a6dba0" stroke-width="1.2" opacity=".6"/>`, r, k);
const tuft = (x: number, y: number, c = "#3f9a55") => [-62, -32, 0, 32, 62].map((r, i) => leaf(x, y, r, i % 2 ? c : shade(c, 0.78), i === 2 ? 0.95 : 0.8)).join("");
const petals = (n: number, rx: number, ry: number, far: number, c: string) => range(n).map((i) => `<ellipse cy="${-far}" rx="${rx}" ry="${ry}" fill="${c}" stroke="${INK}" stroke-width="1.8" transform="rotate(${f1((i / n) * 360)})"/>`).join("");
const stem = (h: number) => line(`M0 0V${-h}`, "#0f2417", 6) + line(`M0 0V${-h}`, "#4fae62", 3);
const BLOOM = {
  sun: (h: number) => stem(h) + at(0, -h, petals(12, 3.6, 7.5, 11, "#ffc42e") + circle(0, 0, 8, "#6a3a1a", S) + range(6).map((i) => circle(f1(Math.cos(i) * 4), f1(Math.sin(i) * 4), 1.1, "#c98544")).join("")),
  rose: (h: number, c: string) => stem(h) + at(0, -h, circle(0, 0, 11, c, S) + fill("M-9 3Q-4 11 6 8Q-1 4 -9 3Z", shade(c, 0.65)) + line("M-5 1Q-5 -6 1 -6Q6 -5 5 0Q3 4 -1 2Q-2 -1 1 -2", shade(c, 0.5), 2) + line("M-8 -4Q-5 -9 0 -9", "#fff", 2, 'opacity=".6"')),
  tulip: (h: number, c: string) => stem(h) + at(0, -h, fill("M-10 -12Q-6 -8 -5 -5Q-3 -14 0 -17Q3 -14 5 -5Q6 -8 10 -12Q14 6 0 8Q-14 6 -10 -12Z", c, S) + line("M-3 3Q-6 -2 -5 -5M3 3Q6 -2 5 -5", shade(c, 0.6), 2) + line("M-8 -4Q-8 1 -5 4", "#fff", 2, 'opacity=".5"')),
  daisy: (h: number) => stem(h) + at(0, -h, petals(9, 3.2, 6, 8, "#ffffff") + circle(0, 0, 5, "#ffc42e", ink(1.8))),
  lavender: (h: number) => stem(h) + range(6).map((i) => ellipse(i % 2 ? 3.4 : -3.4, -h + 8 - i * 4.6, 5 - i * 0.45, 3.8, i % 2 ? "#b79af0" : "#8f6fd8", ink(1.6))).join(""),
};
const PLANTS: [kind: keyof typeof BLOOM, x: number, y: number, h: number, c?: string][][] = [
  [["sun", -26, -12, 30], ["sun", 20, -14, 34], ["lavender", -48, 4, 24], ["lavender", 0, -8, 26], ["lavender", 47, 2, 25], ["rose", -30, 16, 14, "#e8455e"], ["rose", 26, 14, 14, "#ff8a3c"], ["rose", -2, 14, 17, "#ff9ec2"], ["daisy", -14, 31, 11], ["daisy", 14, 32, 10]],
  [["tulip", -30, -14, 26, "#e8455e"], ["tulip", 0, -18, 28, "#ffc42e"], ["tulip", 30, -14, 26, "#c77ae8"], ["tulip", -50, 4, 20, "#ff9ec2"], ["tulip", 50, 4, 20, "#ff7a3c"], ["daisy", -20, 10, 18], ["daisy", 18, 10, 18], ["lavender", 0, 14, 16], ["rose", -30, 28, 9, "#ffffff"], ["rose", 8, 33, 8, "#ff9ec2"], ["rose", 36, 26, 9, "#e8455e"]],
];
function bed(v: number): string {
  const n = 15, stones = range(n).map((i) => {
    const a = ((i + v * 0.4) / n) * Math.PI * 2, x = f1(Math.cos(a) * 67), y = f1(Math.sin(a) * 50 + 7), rx = f1(15 + bit(i + v * 30) * 4), ry = f1(11.5 + bit(i + 9 + v * 30) * 3), c = ["#8d95a8", "#a0a6b2", "#7f879c", "#99968f"][Math.floor(bit(i + 50 + v) * 4)];
    return { y, s: ellipse(x, y + 5, rx, ry, shade(c, 0.45), S) + ellipse(x, y, rx, ry, c, T) + ellipse(x - 3, f1(y - ry * 0.32), f1(rx * 0.6), f1(ry * 0.38), shade(c, 1.35), 'opacity=".7"') + (i % 4 === v ? ellipse(x + 5, f1(y + ry * 0.4), 8, 4, "#5a9048", 'opacity=".9"') : "") };
  });
  const back = stones.filter((o) => o.y <= 0), front = stones.filter((o) => o.y > 0).sort((a, b) => a.y - b.y);
  return shadow(0, 20, 88, 56) + ellipse(0, 6, 66, 49, "#1d100b") + back.map((o) => o.s).join("") + ellipse(0, 4, 58, 42, "url(#soil)", T) + range(16).map((i) => circle(f1((bit(i + 200) - 0.5) * 96), f1((bit(i + 230) - 0.5) * 60 + 6), 2, i % 2 ? "#8a5c3e" : "#26140d", 'opacity=".7"')).join("")
    + PLANTS[v].map(([kind, x, y, h, c]) => tuft(x, y + 4, ["#3f9a55", "#4aa860"][v]) + at(x, y, BLOOM[kind](h, c ?? ""))).join("") + front.map((o) => o.s).join("");
}

export const GARDEN = {
  ...furniture("bed", (v) => sprite(bed(v), [-104, -78, 208, 172], 1, BLUR + radial("soil", 'cx=".4" cy=".3" r=".9"', [[0, "#6d4630"], [1, "#2a170f"]]))),
  ...furniture("gnome", (v) => sprite(gnome(v), [-64, -96, 128, 160], 0.86, BLUR + down("coat", shade(GNOMES[v].coat, 1.2), shade(GNOMES[v].coat, 0.6)) + down("beard", "#ffffff", "#c9d1e4") + linear("hat", 'x1="0" y1="0" x2="1" y2=".6"', [[0, shade(GNOMES[v].hat, 1.3)], [0.5, GNOMES[v].hat], [1, shade(GNOMES[v].hat, 0.5)]]))),
};

// ── Verkaufstische ──

const price = (x: number, y: number, r: number, s: string, k = 1, size = 14) => at(x, y, `${fill("M-26 -11H19L29 0L19 11H-26Z", "#ff3d4f", S)}${fill("M-24 -9H18L21 -6H-24Z", "#ff8a94")}${circle(20, 0, 2.6, "#fff", ink(1.5))}<text x="-5" y="5.4" font-family="Arial Black,Arial" font-weight="900" font-size="${size}" text-anchor="middle" fill="#fff">${s}</text>`, r, k);
const folded = (y: number, w: number, c: string, d: string) => rect(-w / 2, y, w, 13, 6, c, S) + `<path d="${range(Math.floor(w / 11) - 1).map((i) => `M${f1(-w / 2 + 11 + i * 11)} ${y + 2}v9`).join("")}" stroke="${d}" stroke-width="3.5" opacity=".75"/>` + line(`M${-w / 2 + 6} ${y + 3}H${w / 2 - 8}`, "#fff", 1.8, 'opacity=".5"');
const pot = (w: number, h: number) => rect(-w / 2 - 9, -h + 8, w + 18, 6, 3, "#2a2f45", S) + rect(-w / 2, -h, w, h, 6, "url(#chrome)", T) + line(`M${-w / 2 + 6} ${-h + 8}V-7`, "#fff", 3.5, 'opacity=".8"') + ellipse(0, -h, w / 2 + 2, w * 0.15, "#dfe5f5", S) + ellipse(-w * 0.1, -h - 1, w * 0.26, w * 0.05, "#fff") + circle(0, -h - w * 0.15 - 2, 4.5, "#2a2f45", S);
const jar = (x: number, w: number, h: number, c: string, lid: string) => at(x, 0, rect(-w / 2, -h, w, h, 5, c, S) + rect(-w / 2 + 2, -h * 0.68, w - 4, h * 0.42, 2, "#fff6e0") + line(`M${-w / 2 + 6} ${f1(-h * 0.52)}H${w / 2 - 6}M${-w / 2 + 6} ${f1(-h * 0.38)}H${w / 2 - 9}`, "#8a6a5a", 1.8) + rect(-w / 2 - 1, -h - 7, w + 2, 8, 2.5, lid, S) + line(`M${-w / 2 + 3.5} ${-h + 4}V-5`, "#fff", 2, 'opacity=".55"'));
const parcel = (x: number, y: number, w: number, h: number, c: string, bow: string) => at(x, y, rect(-w / 2, -h, w, h, 3, c, S) + rect(-w / 2, -h, w, h * 0.24, 3, shade(c, 1.25), ink(2)) + rect(-4, -h, 8, h, 0, bow) + line(`M${-w / 2 + 4} ${-h * 0.3}V-5`, "#fff", 2, 'opacity=".4"') + both(fill(`M0 ${-h}Q-16 ${-h - 16} -17 ${-h - 4}Q-14 ${-h + 2} 0 ${-h}Z`, bow, S)) + circle(0, -h, 3.6, shade(bow, 1.2), ink(2)));
/** Geschenke, Topfset, Wundermittel, Porzellan und zuletzt die flachen Heizdecken: Hinter diesem Tisch stehen die Gründer */
const GOODS = [
  parcel(-74, 0, 46, 34, "#7d55cf", "#ffc42e") + parcel(-72, -34, 32, 22, "#2f9a90", "#fff0c8") + parcel(-20, 0, 40, 42, "#d8433f", "#fff0c8") + parcel(24, 0, 34, 24, "#f0a43a", "#d8433f") + at(74, -20, line("M0 18V2", INK, 9) + line("M0 18V2", "#aeb7cf", 4) + rect(-14, 15, 28, 6, 3, "#6b7490", S) + circle(0, -10, 22, "#fff", T) + range(8).map((i) => `<path d="M0 -10L${f1(Math.cos((i * Math.PI) / 4) * 19)} ${f1(-10 + Math.sin((i * Math.PI) / 4) * 19)}A19 19 0 0 1 ${f1(Math.cos(((i + 1) * Math.PI) / 4) * 19)} ${f1(-10 + Math.sin(((i + 1) * Math.PI) / 4) * 19)}Z" fill="${["#e0463c", "#ffc42e", "#2f9a90", "#7d55cf"][i % 4]}"/>`).join("") + circle(0, -10, 4.5, "#fff", ink(2)) + fill("M-5 -36H5L0 -27Z", GOLD, ink(2))),
  at(-68, 0, pot(48, 36)) + at(-10, 0, pot(38, 28)) + at(36, 0, pot(28, 21)) + at(82, -8, ellipse(0, 0, 24, 11, "#20253a", T) + ellipse(0, -2, 18, 7, "#3a415e") + line("M-20 -5L-34 -24", INK, 10) + line("M-20 -5L-34 -24", "#a8562e", 5) + ellipse(-5, -4, 7, 2, "#8f9ac0")) + price(12, -48, 7, "3 FÜR 9", 0.95, 9),
  jar(-84, 26, 42, "#7fc4e8", "#2f4f9a") + jar(-54, 22, 30, "#e88ab0", "#8a2a5a") + jar(-28, 20, 24, "#9ad88a", "#2f7a46") + at(4, 0, fill("M-6 -50H6V-36Q15 -30 15 -18V-4Q15 0 11 0H-11Q-15 0 -15 -4V-18Q-15 -30 -6 -36Z", "#c98a2e", S) + rect(-7, -58, 14, 9, 2, "#5a3420", S) + rect(-13, -22, 26, 14, 2, "#fff6e0") + line("M-3 -15H3M0 -18V-12", "#e2303f", 2.5) + line("M-10 -26V-6", "#fff", 2, 'opacity=".6"')) + at(44, -2, range(3).map((i) => rect(-19 + i * 3, -11 - i * 10, 38 - i * 6, 11, 2, ["#f4ead6", "#e6d7ba", "#f4ead6"][i], S) + rect(-10 + i * 2, -8 - i * 10, 18 - i * 3, 4, 1, "#2f9a90")).join("")) + price(84, -26, 10, "GRATIS", 1, 10),
  at(-62, 0, ellipse(0, -18, 24, 18, "url(#china)", T) + line("M22 -22Q34 -26 36 -36", INK, 10) + line("M22 -22Q34 -26 36 -36", "#eef2fc", 5) + `<path d="M-22 -26Q-40 -30 -36 -14Q-32 -8 -22 -12" fill="none" stroke="${INK}" stroke-width="9"/><path d="M-22 -26Q-40 -30 -36 -14Q-32 -8 -22 -12" fill="none" stroke="#eef2fc" stroke-width="4"/>` + ellipse(0, -35, 12, 4, "#dfe5f5", S) + circle(0, -41, 4, "#3b78dd", S) + at(0, -17, petals(5, 3, 4.5, 5, "#3b78dd") + circle(0, 0, 3, GOLD))) + at(2, 0, range(4).map((i) => ellipse(0, -4 - i * 5, 24, 7, i % 2 ? "#ffffff" : "#d5ddf0", S)).join("") + ellipse(0, -19, 15, 3.6, "none", 'stroke="#3b78dd" stroke-width="2"')) + [40, 62].map((x, i) => at(x, i * 2, ellipse(0, -3, 14, 4.5, "#fff", S) + fill("M-10 -20H10L7 -5Q0 -1 -7 -5Z", "url(#china)", S) + ellipse(0, -20, 10, 3, "#c5cfe6", ink(2)) + line("M-8 -13Q0 -10 8 -13", "#3b78dd", 2.2))).join("") + at(92, 0, fill("M-6 -40H6Q5 -30 12 -20Q16 -6 6 0H-6Q-16 -6 -12 -20Q-5 -30 -6 -40Z", "url(#china)", S) + line("M-11 -17Q0 -12 11 -17", "#3b78dd", 3) + at(0, -40, BLOOM.rose(12, "#e8455e")) + at(-3, -40, leaf(0, 0, -50, "#4aa860", 0.7))) + price(26, -42, -8, "-50%", 0.9),
  at(-60, 0, folded(-14, 62, "#d8433f", "#ffcf9a") + folded(-26, 58, "#f0a43a", "#8a3a1a") + folded(-38, 60, "#7d55cf", "#d9c6ff") + folded(-50, 54, "#2f9a90", "#c4fff4")) + at(16, -14, rect(-26, -14, 52, 28, 14, "#d8433f", T) + `<path d="M-12 -12v24M0 -13v26M12 -12v24" stroke="#ffcf9a" stroke-width="4" opacity=".75"/>` + circle(26, 0, 13, "#f0b08a", S) + line("M26 -7Q33 -5 32 2Q29 8 23 5Q21 0 26 -1", "#8a2a2a", 2.5) + line("M-26 4Q-36 14 -28 18", INK, 5) + line("M-26 4Q-36 14 -28 18", "#f4e7d0", 2)) + price(74, -26, -10, "-80%"),
];
const CLOTHS = ["#a8641c", "#b32e44", "#1f7f86", "#2f4fa8", "#7a45cc"];
function stall(v: number): string {
  const hem = "M-110 -2H110V34Q101 42 92 35T73 35T55 35T37 35T18 35T0 35T-18 35T-37 35T-55 35T-73 35T-92 35T-110 34Z";
  return shadow(0, 38, 116, 16) + both(rect(-98, 28, 12, 18, 3, "#4a2c1a", T)) + rect(-108, -34, 216, 42, 8, "#e9dcc6", E) + rect(-103, -29, 206, 30, 5, "url(#linen)") + line("M-98 -26H90", "#fff", 3, 'opacity=".8"')
    + ellipse(-4, -3, 96, 5, "#4a2c2a", 'opacity=".28"') + fill(hem, "url(#cloth)", E) + `<clipPath id="hem"><path d="${hem}"/></clipPath><g clip-path="url(#hem)">`
    // Falten: je eine dunkle und eine helle Kante
    + range(12).map((i) => `<path d="M${-104 + i * 18.4} -2q-5 20 -1 44h8q-5 -22 -1 -44Z" fill="#000" opacity=".2"/><path d="M${-94 + i * 18.4} -2q-3 20 0 42" fill="none" stroke="#fff" stroke-width="2.4" opacity=".16"/>`).join("") + rect(-112, -2, 224, 7, 0, "#000", 'opacity=".25"') + "</g>"
    + `<path d="M-109 27H109" stroke="${GOLD}" stroke-width="3.5" opacity=".9"/><path d="M-107 32H108" stroke="${GOLD}" stroke-width="5" stroke-dasharray="2 4.2" opacity=".75"/>` + at(0, -6, GOODS[v]);
}

// ── Stehtische der Raststätte ──

const cup = at(0, 0, ellipse(0, 5, 18, 7, "#c9d2e6", S) + ellipse(0, 3.5, 17, 6, "#fff") + `<path d="M10 -10Q20 -12 18 -3Q16 2 8 1" fill="none" stroke="${INK}" stroke-width="7"/><path d="M10 -10Q20 -12 18 -3Q16 2 8 1" fill="none" stroke="#fff" stroke-width="2.6"/>` + fill("M-11 -14H11L8 1Q0 6 -8 1Z", "#fff", S) + ellipse(0, -14, 11, 4, "#4a2512", ink(2.5)) + ellipse(-3, -14.6, 4, 1.2, "#b8763e") + line("M-7 -8L-6 -1", "#cdd6ea", 2));
const napkins = rect(-9, -17, 18, 20, 3, "url(#chrome)", S) + rect(-6, -23, 12, 9, 1, "#fff", ink(2.5)) + line("M-5 -11V-2", "#fff", 2.4, 'opacity=".8"');
const bottle = (c: string, cap: string) => fill("M-5 -20H5L8 -13V3H-8V-13Z", c, S) + fill("M-3 -29H3L4 -20H-4Z", cap, ink(2.5)) + rect(-6, -10, 12, 8, 1.5, "#fff", 'opacity=".9"') + line("M-5 -13V-11", "#fff", 2);
const SNACKS = [
  at(-14, -14, cup) + at(23, -16, napkins),
  // Torte und Kaffee
  at(-16, -11, ellipse(0, 5, 22, 9, "#c9d2e6", S) + ellipse(0, 3.5, 21, 8, "#fff") + fill("M-15 -5L15 -11V1L-13 7Z", "#f4d79a", S) + line("M-13 1L14 -4.5", "#d8433f", 3) + fill("M-15 -5L3 -17L15 -11Z", "#fff6ea", S) + circle(3, -16, 4.4, "#e2303f", ink(2.2))) + at(24, -18, cup, 0, 0.82),
  // Pommes rot-weiß
  at(-17, -9, `<g stroke="${INK}" stroke-width="2.4">${range(7).map((i) => rect(-13 + i * 4, -23 + (i % 3) * 4, 5, 22, 1, i % 2 ? "#ffd04a" : "#f0b830", `transform="rotate(${(i - 3) * 5} 0 0)"`)).join("")}</g>` + fill("M-17 -8H17L12 9H-12Z", "#fff", S) + line("M-9 -7L-7 8M0 -7V8M9 -7L7 8", "#e2303f", 4)) + at(16, -16, bottle("#e2303f", "#fff")) + at(33, -13, bottle("#f0b830", "#e2303f")),
  // Zeitung, Brille und ein Glas mit Blume
  at(-13, -12, fill("M-28 -4L15 -14L27 4L-16 14Z", "#f3ecde", S) + line("M-19 -2.5L9 -9", "#3a3444", 3) + line("M-15 3L-2 0M-12 7.5L1 4.5", "#a59c98", 1.6) + fill("M3 -1.5L14 -4L19 3.5L8 6Z", "#6fa8c8") + `<g fill="#d8f4ff" fill-opacity=".5" stroke="${INK}" stroke-width="1.8"><circle cx="-10" cy="-8" r="4"/><circle cx="-1" cy="-10" r="4"/></g>`) + at(29, -12, rect(-6, -14, 12, 16, 3, "#bfe6f5", ink(2.6) + ' fill-opacity=".85"') + at(0, -10, BLOOM.daisy(16), 0, 0.85)),
];
const CHECKS = ["#d8433f", "#2f8a5a", "#3468b8"];
function table(v: number): string {
  const c = CHECKS[v % 3], over = "M-52 -14V6Q-45 17 -37 10Q-31 20 -21 16Q-12 25 0 19Q12 25 21 16Q31 20 37 10Q45 17 52 6V-14Z";
  return shadow(0, 44, 42, 11) + ellipse(0, 44, 26, 9, "#4a5270", T) + ellipse(0, 40, 26, 9, "url(#chrome)", T) + line("M0 38V8", INK, 15) + line("M0 38V8", "#8a94b0", 8) + line("M-2 36V10", "#fff", 2, 'opacity=".7"')
    + fill(over, "#f4e8da", E) + `<clipPath id="ov"><path d="${over}"/></clipPath><clipPath id="top"><ellipse cx="0" cy="-15" rx="52" ry="26"/></clipPath>`
    + `<g clip-path="url(#ov)"><path d="${range(8).map((i) => `M${-46 + i * 13} -20V26`).join("")}" stroke="${c}" stroke-width="6.5" opacity=".7"/><path d="M-56 2Q0 26 56 2" fill="none" stroke="${c}" stroke-width="6" opacity=".6"/><path d="${over}" fill="url(#fall)"/></g>`
    + ellipse(0, -15, 52, 26, "#fbf2e6") + `<g clip-path="url(#top)"><path d="${range(8).map((i) => `M${-46 + i * 13} -42V12`).join("")}" stroke="${c}" stroke-width="6.5" opacity=".5"/><path d="${range(6).map((i) => `M-54 ${-38 + i * 9.4}H54`).join("")}" stroke="${c}" stroke-width="4.6" opacity=".5"/></g>` + ellipse(0, -15, 52, 26, "none", `stroke="${shade(c, 0.6)}" stroke-width="1.8" opacity=".7"`)
    + ellipse(2, -9, 40, 12, "#3a1a1a", 'opacity=".16"') + SNACKS[v % 4];
}

// ── Bussitze ──

/** Was jemand liegen ließ: Kissen, Zeitschrift, Handtasche, Strickzeug */
const LEFT = [
  fill("M-17 -14Q0 -9 17 -14Q13 0 17 14Q0 9 -17 14Q-13 0 -17 -14Z", "#e88a5a", T) + line("M-9 -6Q0 -4 9 -6", "#ffd9b8", 2.5) + circle(0, 1, 3, "#a84a2a"),
  at(0, 0, rect(-13, -18, 26, 36, 2, "#f4ead6", T) + rect(-10, -15, 20, 9, 1, "#e2303f") + rect(-10, -3, 20, 11, 1, "#5fb0d8") + line("M-9 12H7", "#8a7a78", 2)),
  `<path d="M-9 -9Q-8 -22 0 -22Q8 -22 9 -9" fill="none" stroke="${INK}" stroke-width="8"/><path d="M-9 -9Q-8 -22 0 -22Q8 -22 9 -9" fill="none" stroke="#a8643a" stroke-width="3.5"/>` + fill("M-17 -10H17L20 14Q0 20 -20 14Z", "#a8643a", T) + fill("M-17 -10H17L14 3Q0 8 -14 3Z", "#c98050", S) + circle(0, 4, 3.6, GOLD, ink(2)),
  circle(-2, 4, 14, "#d86a9a", T) + line("M-13 0Q-2 -8 9 -2M-14 7Q-1 0 11 6M-8 14Q0 8 8 13", "#ffc0d8", 2.2) + line("M0 0L18 -18M4 6L22 -6", INK, 6) + line("M0 0L18 -18M4 6L22 -6", "#dfe5f5", 2.6) + circle(18, -18, 3, GOLD, ink(1.8)) + circle(22, -6, 3, GOLD, ink(1.8)),
];
const SHAPES = [["M-9 5L-3 -5L3 5L9 -5", "#ffb13d"], ["M-6 5Q0 -9 6 5", "#4fd8c8"], ["M-5 5L0 -5L5 5Z", "#ff7ab0"]];
const oneSeat = (k: number) => shadow(6, 38, 56, 18) + rect(-36, -39, 88, 80, 17, "#241452", E) + rect(-34, -37, 82, 71, 15, "url(#plush)")
  + `<clipPath id="sit${k}"><rect x="-34" y="-37" width="82" height="71" rx="15"/></clipPath><g clip-path="url(#sit${k})">` + range(9).map((i) => { const [d, c] = SHAPES[(i + k) % 3]; return `<path d="${d}" transform="translate(${f1(-16 + (i % 3) * 25 + bit(i + k * 11) * 7)} ${f1(-25 + Math.floor(i / 3) * 24 + bit(i + 40 + k) * 6)}) rotate(${Math.floor(bit(i + k * 7 + 90) * 8) * 45})" fill="none" stroke="${c}" stroke-width="4" stroke-linejoin="round" opacity=".85"/>`; }).join("") + rect(-34, -37, 82, 71, 0, "url(#weave)", 'opacity=".6"') + "</g>"
  // Naht und Glanz auf dem Polster
  + `<rect x="-28" y="-31" width="70" height="59" rx="11" fill="none" stroke="#d6bcff" stroke-width="1.6" stroke-dasharray="4 3" opacity=".55"/>` + line("M34 -28Q42 -26 42 -14", "#fff", 3, 'opacity=".35"')
  + [-46, 35].map((y) => rect(-20, y + 3, 64, 12, 6, "#0c0e1a") + rect(-20, y, 64, 12, 6, "url(#rubber)", T) + line(`M-12 ${y + 3.5}H34`, "#8f9ac0", 2, 'opacity=".7"')).join("")
  + rect(-54, -45, 32, 92, 14, "url(#back)", E) + line("M-27 -34V36", "#ff9db0", 2.6, 'opacity=".55"') + line("M-49 -30V34", "#fff", 2.6, 'opacity=".3"')
  // Schonbezug mit Spitze, wie im echten Reisebus
  + fill(`M-56 -26H-36${range(4).map((i) => `A6.5 6.5 0 0 1 -36 ${-13 + i * 13}`).join("")}H-56Q-60 0 -56 -26Z`, "#f6eedd", ink(2.4)) + range(4).map((i) => circle(-34.5, -19.5 + i * 13, 1.7, "#bba784")).join("") + line("M-49 -18V18", "#d8c8a8", 2);
/** Welches Teil auf welchem Doppelsitz liegt, oben oder unten. Die Gründer sitzen im 2. und 6. unten und im 3. oben */
const FOUND: Record<number, [item: number, upper: boolean]> = { 0: [0, false], 3: [3, true], 5: [1, true], 6: [2, false] };
/** Doppelsitz: ein Hindernis ohne Lücke, in der etwas hängen bliebe */
const seat = (v: number) => [true, false].map((upper) => at(0, upper ? -52 : 53, oneSeat(v + (upper ? 0 : 9)) + (FOUND[v]?.[1] === upper ? at(12, -1, LEFT[FOUND[v][0]], upper ? 12 : -10) : ""))).join("");

const CHROME = linear("chrome", 'x1="0" y1="0" x2="1" y2="0"', [[0, "#c5cde0"], [0.3, "#f4f7ff"], [0.6, "#8f99b4"], [1, "#4a5270"]]);
let s = 11;
const WEAVE = weaveDefs(() => ((s = (s * 16807) % 2147483647) / 2147483647), "weave", 7, 2.4);
export const COACH_TOUR = {
  ...furniture("seat", (v) => sprite(seat(v), [-72, -112, 144, 234], 1, BLUR + WEAVE + linear("plush", 'x1="0" y1="0" x2="1" y2="1"', [[0, "#8156cc"], [1, "#3a2280"]]) + linear("back", 'x1="0" y1="0" x2="1" y2="0"', [[0, "#432888"], [0.6, "#8a5ad6"], [1, "#5a38a8"]]) + down("rubber", "#4a526e", "#20253a"))),
  ...furniture("stall", (v) => sprite(stall(v), [-128, -84, 256, 144], 1, BLUR + CHROME + down("linen", "#fffaf0", "#e2d2ba") + down("china", "#ffffff", "#c2cde6") + down("cloth", shade(CLOTHS[v], 1.2), shade(CLOTHS[v], 0.6)))),
  ...furniture("table", (v) => sprite(table(v), [-66, -62, 132, 126], 1, BLUR + CHROME + linear("fall", 'x1="0" y1="0" x2="0" y2="1"', [[0, "#2a0a1a66"], [0.45, "#2a0a1a10"], [1, "#2a0a1a55"]]))),
};
