// Baut die Overlay-Seite als eigenständiges Paket für OMA Hub Studio (läuft dort auf dem PC, ohne Next).
//   node scripts/build-studio-overlay.mjs <Zielordner>
// Ergebnis: overlay.js, overlay.css, meta.json und public/ (Bilder und Schriften). Gleicher Code wie
// /overlay/streamer/[userId]; nach Änderungen am Overlay neu bauen, bevor ein Installer entsteht.
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
if (!process.argv[2]) { console.error("Zielordner fehlt"); process.exit(1); }
const OUT = path.resolve(process.argv[2]);
const rel = (p) => path.relative(ROOT, p).replace(/\\/g, "/");

const shim = path.join(ROOT, "src/studio-overlay/shims.tsx");
const r = await build({
  entryPoints: [path.join(ROOT, "src/studio-overlay/main.tsx")],
  absWorkingDir: ROOT, tsconfig: path.join(ROOT, "tsconfig.json"), jsx: "automatic",
  bundle: true, minify: true, write: false, outdir: OUT, external: ["/fonts/*"], metafile: true, format: "iife", target: "chrome130", legalComments: "none",
  alias: { "next/image": shim, "next/link": shim, "next/navigation": shim },
  define: { "process.env.NODE_ENV": '"production"', "process.env.OMA_BUILD_ID": '"dev"', "process.env": "{}" },
});
const js = r.outputFiles.find((f) => f.path.endsWith(".js")).text;
const own = r.outputFiles.find((f) => f.path.endsWith(".css"))?.text ?? ""; // von Komponenten importiertes CSS
const sources = Object.keys(r.metafile.inputs).filter((f) => /^src\/.*\.tsx?$/.test(f));

// Nur die Klassen der wirklich verwendeten Dateien — sonst landet die halbe Webseite im CSS
const cssFile = path.join(ROOT, "src/app/(overlay)/overlay.css");
const css = fs.readFileSync(cssFile, "utf8").replace('@import "tailwindcss";', [
  '@import "tailwindcss" source(none);',
  ...sources.map((f) => `@source "${path.relative(path.dirname(cssFile), path.join(ROOT, f)).replace(/\\/g, "/")}";`),
].join("\n"));
if (!css.includes("source(none)")) throw new Error("overlay.css importiert Tailwind nicht mehr wie erwartet");
const font = `@font-face{font-family:"Space Grotesk";src:url(/fonts-local/SpaceGrotesk.woff2) format("woff2");font-weight:400 700;font-display:swap}
@font-face{font-family:"Plus Jakarta Sans";src:url(/fonts-local/PlusJakartaSans.woff2) format("woff2");font-weight:200 800;font-display:swap}
:root{--font-display:"Space Grotesk";--font-jakarta:"Plus Jakarta Sans"}
`;
const styled = await postcss([tailwind({ optimize: { minify: true } })]).process(css, { from: cssFile });

// Bilder: der Overlay-Ordner ganz (Namen werden teils zusammengesetzt), sonst nur, was im Code steht
const pub = path.join(ROOT, "public");
const wanted = new Set();
const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) { if (e.name !== "thumbs") walk(p); } else wanted.add(p); } };
walk(path.join(pub, "overlay"));
walk(path.join(pub, "fonts"));
for (const m of js.matchAll(/["'`(](\/(?:icons|brand|pokale|event-covers|game-covers)\/[\w./ -]+\.(?:png|webp|jpg|svg))/g)) wanted.add(path.join(pub, m[1]));
// icons.tsx: Pi("datei") → /icons/ui/datei.png
for (const f of fs.readdirSync(path.join(pub, "icons/ui"))) if (js.includes(`"${f.replace(/\.png$/, "")}"`)) wanted.add(path.join(pub, "icons/ui", f));

fs.mkdirSync(OUT, { recursive: true });
fs.rmSync(path.join(OUT, "public"), { recursive: true, force: true });
let bytes = 0;
for (const f of wanted) {
  if (!fs.existsSync(f)) { console.warn("fehlt:", rel(f)); continue; }
  const to = path.join(OUT, "public", path.relative(pub, f));
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(f, to);
  bytes += fs.statSync(f).size;
}
fs.mkdirSync(path.join(OUT, "public/fonts-local"), { recursive: true });
for (const f of ["SpaceGrotesk.woff2", "PlusJakartaSans.woff2"]) fs.copyFileSync(path.join(ROOT, "src/app/fonts", f), path.join(OUT, "public/fonts-local", f));

const schema = Number(/STUDIO_DATA_SCHEMA = (\d+)/.exec(fs.readFileSync(path.join(ROOT, "src/lib/overlay-data-rules.ts"), "utf8"))[1]);
let commit = "";
try { commit = execSync("git rev-parse --short HEAD", { cwd: ROOT }).toString().trim(); } catch { /* ohne git */ }
fs.writeFileSync(path.join(OUT, "overlay.js"), js);
fs.writeFileSync(path.join(OUT, "overlay.css"), font + styled.css + own);
fs.writeFileSync(path.join(OUT, "meta.json"), `${JSON.stringify({ schema, commit })}\n`);
console.log(`JS ${Math.round(js.length / 1024)} KB, CSS ${Math.round(styled.css.length / 1024)} KB, ${wanted.size} Dateien ${(bytes / 1048576).toFixed(1)} MB, ${sources.length} Quellen`);
