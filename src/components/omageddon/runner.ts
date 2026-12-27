// ============================================
// OMAgeddon — Spielschleife im Browser
// ============================================
// Rechnet die Spiellogik in festen 60-Hz-Ticks, zeichnet jede Eingabe auf (der Server spielt den Lauf damit nach)
// und übergibt Zustand und Ereignisse an Grafik und Ton.

import { Cmd, encodeInput, OmageddonEngine, replay, type GameEvent, type RunSetup } from "@/lib/omageddon/engine";
import { ENEMIES, type WeaponId } from "@/lib/omageddon/data";
import { gameAudio, type Sfx } from "./audio";
import { MoveInput, type StickView } from "./input";
import { GameRenderer } from "./renderer";

const STEP_MS = 1000 / 60;
/** Mehr Ticks je Bild werden nicht nachgeholt (z. B. nach einem Hänger) */
const MAX_CATCHUP = 6;
const SYNC_MS = 100;
/** So oft wird während einer Welle der Zwischenstand gesichert */
const SAVE_MS = 2000;

const SOUNDS: Partial<Record<GameEvent["type"], Sfx>> = {
  hit: "hit", kill: "kill", stab: "stab", beam: "beam", throw: "throw", boom: "boom", hurt: "hurt", coin: "coin",
  level: "level", enemyShot: "shot", bossSpawn: "boss", waveStart: "wave", sweep: "sweep", spray: "spray", parry: "parry", soup: "soup", ram: "ram", build: "build", bolt: "bolt",
  charge: "charge", bump: "ram", toss: "throw", splat: "splat", steal: "steal", refund: "buy", call: "call", suck: "suck", zap: "zap", pop: "splat", block: "parry", shove: "ram", magnet: "call", fence: "fence", phase: "boss", won: "won", lost: "lost",
};

export class GameRunner {
  game: OmageddonEngine;
  inputs: number[] = [];
  paused = false;
  /** Millisekunden seit dem Ende des Laufs: der Endbildschirm wartet, bis der Schluss zu sehen war */
  overFor = 0;
  /** Gemessene Bilder pro Sekunde (Testanzeige) */
  fps = 60;

  private renderer = new GameRenderer();
  private input: MoveInput;
  private raf = 0;
  private last = 0;
  private acc = 0;
  private lastSync = 0;
  private lastSave = 0;
  private slowmo = 0;
  private dead = false;

  private reported = false;

  constructor(host: HTMLElement, seed: number, weapon: WeaponId, setup: RunSetup, private onSync: () => void, private onOver: (r: GameRunner) => void, onStick: (s: StickView | null) => void,
    /** Zwischenstand sichern */
    private onSave: (r: GameRunner) => void, resume?: { inputs: number[]; frames: number }) {
    this.game = resume ? replay(seed, weapon, resume.inputs, resume.frames, setup) : new OmageddonEngine(seed, weapon, setup);
    if (resume) {
      this.inputs = [...resume.inputs];
      this.game.drainEvents();
      this.paused = this.game.phase === "wave";
    }
    this.input = new MoveInput(host, onStick, () => !this.paused && this.game.phase === "wave");
    void this.renderer.init(host).then(() => {
      if (this.dead) return;
      this.last = performance.now();
      // Wiederhergestellter Lauf, der schon zu Ende war: Wertung nachholen
      this.report();
      this.raf = requestAnimationFrame(this.frame);
    });
  }

  restart(seed: number, weapon: WeaponId, setup: RunSetup): void {
    this.inputs = [];
    this.reported = false;
    this.game = new OmageddonEngine(seed, weapon, setup);
    this.paused = false;
    this.acc = 0;
    this.slowmo = 0;
    this.overFor = 0;
    this.input.reset();
    this.onSync();
  }

  setPaused(p: boolean): void {
    if (this.paused === p) return;
    this.paused = p;
    this.acc = 0;
    this.input.reset();
    this.onSync();
  }

  /** Aktion in Laden/Levelauswahl. Liefert, ob sie erlaubt war. */
  send(cmd: number): boolean {
    const ok = this.apply(cmd);
    if (cmd >= Cmd.Buy && cmd !== Cmd.NextWave && cmd !== Cmd.Forfeit) gameAudio.play(ok ? "buy" : "no");
    if (ok && cmd === Cmd.Endless) {
      // Der Sieg ist gemeldet, das Ende des Endlos-Laufs kommt noch
      this.reported = false;
      this.overFor = 0;
    }
    if (ok) { this.flush(); this.onSave(this); }
    this.report();
    this.onSync();
    return ok;
  }

  destroy(): void {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.input.destroy();
    this.renderer.destroy();
  }

  private apply(cmd: number): boolean {
    const frame = this.game.frame;
    if (!this.game.apply(cmd)) return false;
    this.inputs.push(encodeInput(frame, cmd));
    return true;
  }

  /** Beendeten Lauf genau einmal melden */
  private report(): void {
    if (this.reported || (this.game.phase !== "won" && this.game.phase !== "lost")) return;
    this.reported = true;
    this.onSave(this);
    this.onOver(this);
  }

  private flush(): void {
    const events = this.game.drainEvents();
    if (!events.length) return;
    this.renderer.onEvents(events, this.game);
    for (const e of events) {
      const s = SOUNDS[e.type];
      if (s) gameAudio.play(s);
      if (e.type === "lost" || (e.type === "kill" && ENEMIES[e.kind].boss) || (e.type === "phase" && e.phase === 3)) this.slowmo = 45;
    }
  }

  private frame = (now: number) => {
    if (this.dead) return;
    const ms = Math.min(250, now - this.last);
    this.last = now;
    if (ms > 0) this.fps += (1000 / ms - this.fps) * 0.05;
    const phase = this.game.phase;
    let dt = 0;
    if (phase === "won" || phase === "lost") this.overFor += ms;
    if (!this.paused) {
      dt = Math.min(MAX_CATCHUP, ms / STEP_MS);
      if (this.slowmo > 0) { this.slowmo -= dt; dt *= 0.35; }
      if (phase === "wave") {
        this.acc += dt;
        let steps = 0;
        while (this.acc >= 1 && steps++ < MAX_CATCHUP && this.game.phase === "wave") {
          const dir = this.input.dir();
          if (dir !== this.game.moveDir) this.apply(dir);
          this.game.tick();
          this.acc -= 1;
        }
        if (this.acc >= 1) this.acc = 0;
        this.flush();
        this.report();
      }
    }
    this.renderer.draw(this.game, this.game.phase === "wave" ? this.acc : 1, dt);
    const changed = this.game.phase !== phase;
    if (changed || (phase === "wave" && !this.paused && now - this.lastSave > SAVE_MS)) {
      this.lastSave = now;
      this.onSave(this);
    }
    if (now - this.lastSync > SYNC_MS || changed) {
      this.lastSync = now;
      this.onSync();
    }
    this.raf = requestAnimationFrame(this.frame);
  };
}
