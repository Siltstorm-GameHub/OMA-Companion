// Baut die Hörprobe soundtrack/hoerprobe.html aus den gerenderten Stücken.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

interface Info { file: string; title: string; group: string; about: string; key: string; bpm: number; loop: boolean; seconds: number }
const list = readdirSync("soundtrack/wav").filter((f) => f.endsWith(".json")).sort().map((f) => JSON.parse(readFileSync(`soundtrack/wav/${f}`, "utf8")) as Info);
const time = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
// Loops laufen aus der WAV-Datei: MP3 fügt am Rand eine kleine Lücke ein
const row = (p: Info) => `<li><div><h3>${p.title}</h3><p>${p.about}</p><p class="meta">${time(p.seconds)} min · ${p.bpm} Schläge pro Minute · ${p.key}${p.loop ? " · läuft nahtlos im Kreis" : ""}</p></div>
<div class="play"><audio controls preload="none"${p.loop ? " loop" : ""} src="${p.loop ? `wav/${p.file}.wav` : `mp3/${p.file}.mp3`}"></audio><p class="meta"><a href="wav/${p.file}.wav" download>WAV</a> <a href="mp3/${p.file}.mp3" download>MP3</a></p></div></li>`;
writeFileSync("soundtrack/hoerprobe.html", `<!DOCTYPE html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>OMA Soundtrack</title>
<style>
body{margin:0;background:#0b1120;color:#f7f7f5;font:16px/1.5 "Space Grotesk",system-ui,sans-serif}main{max-width:920px;margin:auto;padding:40px 20px 80px}
h1{font-size:34px;margin:0 0 6px}h2{font-size:20px;color:#2dd4bf;margin:44px 0 4px}h3{font-size:17px;margin:0}p{margin:4px 0;max-width:62ch}.meta{color:#9fb0c6;font-size:14px}
ul{list-style:none;margin:0;padding:0}li{display:grid;grid-template-columns:1fr 320px;gap:20px;align-items:center;padding:18px 0;border-bottom:1px solid #24304a}audio{width:100%;color-scheme:dark}a{color:#2dd4bf;margin-right:12px}
@media(max-width:720px){li{grid-template-columns:1fr;gap:8px}}
</style><main><h1>OMA Soundtrack</h1><p>Alle Stücke beruhen auf denselben drei aufsteigenden Tönen: O, M, A.</p>
${[...new Set(list.map((p) => p.group))].map((g) => `<h2>${g}</h2><ul>${list.filter((p) => p.group === g).map(row).join("")}</ul>`).join("")}
</main><script>addEventListener("play",(e)=>document.querySelectorAll("audio").forEach((a)=>a!==e.target&&a.pause()),true)</script></html>`);
