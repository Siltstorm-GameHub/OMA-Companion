// Rechnet das OMA-Logo in Stickgarn um und legt es als src/components/omageddon/rug-logo.ts ab (Teppich im Wohnzimmer).
// Nur nötig, wenn sich das Logo ändert: node scripts/omageddon-teppichlogo.mjs [Vorschau.png]
import { writeFileSync } from "node:fs";
import sharp from "sharp";

const OUT = 416, N = OUT * 2, THREAD = 7.5, STITCH = 34;
/** Garnfarben mit Stichrichtung in Grad, in der Reihenfolge, in der gestickt wird */
const YARNS = [
  { rgb: [24, 138, 132], angle: 24 }, { rgb: [156, 40, 54], angle: -38 }, { rgb: [232, 224, 212], angle: 78 }, { rgb: [26, 22, 30], angle: 52 }, { rgb: [122, 92, 72], angle: 12 },
].map((y) => ({ ...y, c: Math.cos((y.angle * Math.PI) / 180), s: Math.sin((y.angle * Math.PI) / 180) }));

const src = await sharp("public/OMALogoNew.png").trim().resize(N, N, { fit: "contain", background: "#0000" }).ensureAlpha().raw().toBuffer();
const kind = new Int8Array(N * N).fill(-1);
for (let i = 0; i < N * N; i++) {
  const [r, g, b, a] = src.subarray(i * 4, i * 4 + 4);
  if (a < 128) continue;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  kind[i] = max < 62 ? 3 : g > r + 24 && b > r + 24 ? 0 : r > g + 55 ? 1 : min > 135 ? 2 : r > b + 8 ? 4 : max < 110 ? 3 : 2;
}
const at = (x, y) => (x < 0 || y < 0 || x >= N || y >= N ? -1 : kind[Math.round(y) * N + Math.round(x)] ?? -1);
/** Fester Zufall je Faden */
const rnd = (a, b, c) => { const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return v - Math.floor(v); };

const out = Buffer.alloc(N * N * 4);
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
  let hit = -1, shade = 1;
  const own = at(x, y);
  YARNS.forEach((yarn, k) => {
    const u = x * yarn.c + y * yarn.s, v = -x * yarn.s + y * yarn.c, row = Math.floor(v / THREAD), mid = (row + 0.5) * THREAD;
    // Der Faden bekommt die Farbe seiner Mittellinie, dadurch werden die Ränder wie gestickt
    if (at(u * yarn.c - mid * yarn.s, u * yarn.s + mid * yarn.c) !== k && !(own === k && hit < 0)) return;
    const across = Math.abs(v - mid) / (THREAD / 2), along = (((u + (row % 3) * (STITCH / 3)) % STITCH) + STITCH) % STITCH, end = Math.min(along, STITCH - along);
    hit = k;
    shade = (1.22 - 0.6 * across ** 2.2) * (end < 2.5 ? 0.68 : 1) * (0.88 + 0.24 * rnd(row, Math.floor((u + (row % 3) * (STITCH / 3)) / STITCH), k));
  });
  if (hit < 0) continue;
  const o = (y * N + x) * 4;
  // Dunkles Garn glänzt sonst nicht genug, um als Faden zu erkennen zu sein
  const lift = hit === 3 ? 26 * (shade - 0.6) : 0;
  YARNS[hit].rgb.forEach((c, i) => { out[o + i] = Math.max(0, Math.min(255, c * shade + lift)); });
  out[o + 3] = 255;
}
const raw = { raw: { width: N, height: N, channels: 4 } };
const webp = await sharp(out, raw).resize(OUT, OUT).webp({ quality: 58, alphaQuality: 60, effort: 6 }).toBuffer();
writeFileSync("src/components/omageddon/rug-logo.ts", `// Erzeugt von scripts/omageddon-teppichlogo.mjs: das OMA-Logo als Stickerei. Nicht von Hand ändern.\nexport const RUG_LOGO = "data:image/webp;base64,${webp.toString("base64")}";\n`);
if (process.argv[2]) await sharp(webp).flatten({ background: "#2c1c30" }).png().toFile(process.argv[2]);
console.log(`${(webp.length / 1024).toFixed(0)} KB`);
