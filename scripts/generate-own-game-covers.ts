/**
 * Erzeugt die Titelbilder der eigenen Spiele für die Spieleliste (public/game-covers/*.jpg, 920×430 wie bei Steam).
 * Braucht Playwright mit Chromium:
 *
 *   npx tsx scripts/generate-own-game-covers.ts
 *
 * Welche Spiele das sind: src/lib/games/own-games.ts.
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { CELL_COLORS } from "@/components/blocks/render";
import { levelBackground } from "@/components/blocks/palette";
import { heroIcon, spriteIcon } from "@/components/omageddon/sprites";
import { BOSS_SPRITES } from "@/components/omageddon/bosses";
import { kitchen } from "@/components/omageddon/kitchen";

const W = 920, H = 430;
const file = (p: string, mime: string) => `data:${mime};base64,${fs.readFileSync(path.join(process.cwd(), p)).toString("base64")}`;
const FONT = file("src/app/fonts/PlusJakartaSans.woff2", "font/woff2");
const LOGO = file("public/brand/logo-256.png", "image/png");

const page = (body: string, background: string) => `<!doctype html><style>
@font-face{font-family:J;src:url(${FONT});font-weight:200 800}
*{margin:0;box-sizing:border-box}body{width:${W}px;height:${H}px;overflow:hidden;position:relative;background:${background};font-family:J;font-weight:800;color:#fff}
.a{position:absolute}.s{position:absolute;border-radius:20%;background-image:linear-gradient(rgb(255 255 255/.18),transparent 50%,rgb(0 0 0/.38))}
.s:after{content:"";position:absolute;left:16%;top:13%;width:68%;height:20%;border-radius:99px;background:rgb(255 255 255/.5)}
h1{letter-spacing:-.04em;line-height:1;text-shadow:0 6px 28px rgb(0 0 0/.55)}</style>${body}`;

// Schriftzug jeweils oben: Auf der Spieleseite liegt der Name über der unteren Hälfte des Bilds

// ── OMA Blocks: Steine wie im Spiel, unten gestapelt, einer fällt ──
const S = 43;
const stone = (x: number, y: number, color: number, alpha = 1) =>
  `<i class="s" style="left:${x * S + 1}px;top:${y * S + 1}px;width:${S - 2}px;height:${S - 2}px;background-color:${CELL_COLORS[color]};opacity:${alpha}"></i>`;
const STACK = [
  "7......................",
  "77..................66.",
  "17.3.............4.266.",
  "1133.5........4442.2222",
];
const blocks = page(
  STACK.flatMap((row, r) => [...row].map((c, x) => (c === "." || x * S >= W ? "" : stone(x, 6 + r, Number(c))))).join("") +
  [[18, 1], [18, 2], [18, 3], [19, 3]].map(([x, y]) => stone(x, y, 5)).join("") +
  [[1, 1], [2, 1], [3, 1], [2, 2]].map(([x, y]) => stone(x, y, 3)).join("") +
  `<div class="a" style="inset:0;display:flex;align-items:center;justify-content:center;gap:22px;padding-bottom:210px"><img src="${LOGO}" width="128" height="128" style="border-radius:50%;background:#000;box-shadow:0 8px 34px rgb(0 0 0/.5)"><h1 style="font-size:118px">Blocks</h1></div>`,
  levelBackground(1),
);

// ── OMAgeddon: die Altmeisterin in ihrer Küche, Gegner rundherum ──
const img = (src: string, x: number, y: number, h: number, r = 0) => `<img class="a" src="${src}" style="left:${x}px;top:${y}px;height:${h}px;transform:rotate(${r}deg);filter:drop-shadow(0 10px 14px rgb(0 0 0/.5))">`;
const omageddon = page(
  `<img class="a" src="${kitchen(true, 50)}" style="left:-60px;top:0;height:${H}px;filter:brightness(.36) saturate(1.1)">` +
  `<div class="a" style="inset:0;background:radial-gradient(60% 90% at 24% 55%,rgb(45 212 191/.35),transparent),linear-gradient(transparent 45%,#07070dee)"></div>` +
  img(heroIcon("normal"), 40, 62, 330) +
  img(spriteIcon("toaster"), 420, 200, 140, -10) + img(spriteIcon("vacuum"), 572, 226, 130, 6) + img(`data:image/svg+xml,${encodeURIComponent(BOSS_SPRITES.mixer.svg)}`, 708, 172, 205, 5) +
  // Schriftzug wie auf dem Startbildschirm des Spiels: cremefarben, dicke braune Kontur, Buchstaben leicht im Bogen
  `<svg class="a" style="left:0;top:0;filter:drop-shadow(0 12px 12px rgb(0 0 0/.6))" width="${W}" height="${H}"><defs><linearGradient id="t" x2="0" y2="1"><stop offset=".2" stop-color="#fff6e2"/><stop offset=".85" stop-color="#ffc872"/></linearGradient><path id="arc" d="M308 144Q596 88 884 144"/></defs>` +
  [`transform="translate(0 9)" fill="#4a2412"`, `fill="url(#t)"`].map((a) =>
    `<text font-family="J" font-weight="800" font-size="87" letter-spacing="-1" stroke-width="18" stroke-linejoin="round" paint-order="stroke" text-anchor="middle" stroke="#4a2412" ${a}><textPath href="#arc" startOffset="50%">OMAgeddon</textPath></text>`).join("") + `</svg>`,
  "#07070d",
);

async function main() {
  const { chromium } = createRequire(import.meta.url)("playwright") as { chromium: { launch(): Promise<{ newPage(o: object): Promise<{ setContent(h: string): Promise<void>; waitForTimeout(ms: number): Promise<void>; screenshot(o: object): Promise<unknown> }>; close(): Promise<void> }> } };
  const browser = await chromium.launch();
  const out = path.join(process.cwd(), "public", "game-covers");
  fs.mkdirSync(out, { recursive: true });
  for (const [name, html] of [["oma-blocks", blocks], ["omageddon", omageddon]]) {
    const p = await browser.newPage({ viewport: { width: W, height: H } });
    await p.setContent(html);
    await p.waitForTimeout(400);
    await p.screenshot({ path: path.join(out, `${name}.jpg`), type: "jpeg", quality: 86 });
  }
  await browser.close();
}
main();
