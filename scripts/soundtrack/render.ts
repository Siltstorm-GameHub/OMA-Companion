// Rendert den Soundtrack nach /soundtrack (nicht im Git): npx tsx scripts/soundtrack/render.ts
// Die Stücke laufen in mehreren Prozessen gleichzeitig, höchstens so viele wie die Hälfte der Kerne.
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { loudness, mix, peakOf, RATE, wav } from "./mixer";
import { PIECES } from "./songs";

const job = process.argv[2];
mkdirSync("soundtrack/wav", { recursive: true });
if (job !== undefined) for (const p of PIECES[Number(job)]()) {
  const out = mix(p.hits, p.mix);
  writeFileSync(`soundtrack/wav/${p.file}.wav`, wav(out, p.mix.loop));
  writeFileSync(`soundtrack/wav/${p.file}.json`, JSON.stringify({ file: p.file, title: p.title, group: p.group, about: p.about, key: p.key, bpm: p.bpm, loop: p.mix.loop, seconds: out[0].length / RATE }));
  console.log(p.file.padEnd(32), `${(out[0].length / RATE).toFixed(1)} s`, `${loudness(out).toFixed(1)} LUFS`, `Spitze ${(20 * Math.log10(peakOf(out))).toFixed(1)} dB`, `${p.hits.length} Töne`);
} else {
  let next = 0;
  const worker = async () => {
    while (next < PIECES.length) {
      const i = next++;
      await new Promise<void>((done) => spawn(process.execPath, [...process.execArgv, process.argv[1], String(i)], { stdio: "inherit" }).on("exit", (code) => { if (code) process.exitCode = 1; done(); }));
    }
  };
  void Promise.all(Array.from({ length: Math.max(1, Math.min(PIECES.length, cpus().length >> 1)) }, worker));
}
