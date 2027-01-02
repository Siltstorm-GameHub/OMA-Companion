// ============================================
// OMAgeddon — Spielschleife im Browser
// ============================================
// Rechnet die Spiellogik in festen 60-Hz-Ticks, zeichnet jede Eingabe auf (der Server spielt den Lauf damit nach)
// und übergibt Zustand und Ereignisse an Grafik und Ton.

import { Cmd, encodeInput, OmageddonEngine, Replay, type GameEvent, type RunSetup } from "@/lib/omageddon/engine";
import { ENEMIES, type WeaponId } from "@/lib/omageddon/data";
import { gameAudio, type Sfx } from "./audio";
import { MoveInput, type StickView } from "./input";
import { GameRenderer, loadTextures } from "./renderer";
import { FINALE } from "./songs";

const STEP_MS = 1000 / 60;
/** Mehr Ticks je Bild werden nicht nachgeholt (z. B. nach einem Hänger) */
const MAX_CATCHUP = 6;
const SYNC_MS = 100;
/** So selten wird der Raum hinter den Menüs gezeichnet */
const MENU_DRAW_MS = 60, SHOP_DRAW_MS = 250;
/** So oft wird während einer Welle der Zwischenstand gesichert; lange Läufe seltener, weil das Schreiben länger dauert */
const SAVE_MS = 2000, SAVE_MS_PER_INPUT = 0.1;
/** Lauf wiederherstellen: so lange am Stück rechnen, dann darf der Browser zeichnen */
const RESTORE_MS = 24;

const SOUNDS: Partial<Record<GameEvent["type"], Sfx>> = {
  hit: "hit", kill: "kill", victory: "unlock", stab: "stab", beam: "beam", throw: "throw", boom: "boom", hurt: "hurt", coin: "coin",
  level: "level", enemyShot: "shot", bossSpawn: "boss", waveStart: "wave", sweep: "sweep", spray: "spray", parry: "parry", soup: "soup", ram: "ram", build: "build", bass: "bass", bolt: "bolt",
  dig: "dig", burst: "burst", split: "burst", echo: "echo", lag: "lag", snapback: "snapback", glitching: "lag", offline: "dark",
  charge: "charge", blink: "zap", jack: "call", bang: "boom", treat: "steal", bump: "ram", toss: "throw", splat: "splat", steal: "steal", refund: "buy", call: "call", suck: "suck", zap: "zap", pop: "splat", block: "parry", shove: "ram", magnet: "call", fence: "fence", curve: "horn", slide: "slide", roll: "charge", snap: "throw", steam: "steam", rally: "call", spin: "spin", prize: "prize", print: "print", kick: "ram", goal: "unlock", unplug: "fizzle", bark: "bark", tent: "sweep", patch: "merge", flicker: "fizzle", dark: "dark", lit: "program", phase: "boss", won: "won", lost: "lost",
};

export class GameRunner {
  game: OmageddonEngine;
  inputs: number[] = [];
  paused = false;
  /** Millisekunden seit dem Ende des Laufs: der Endbildschirm wartet, bis der Schluss zu sehen war */
  overFor = 0;
  /** Gemessene Bilder pro Sekunde (Testanzeige) */
  fps = 60;

  /** Unterbrochener Lauf wird gerade nachgerechnet: Anteil 0 bis 1, sonst null */
  restoring: number | null = null;

  private renderer = new GameRenderer();
  private input: MoveInput;
  private raf = 0;
  private last = 0;
  private acc = 0;
  private lastSync = 0;
  private lastSave = 0;
  /** Zuletzt gezeichnet, und die Zeit (in Ticks) seitdem */
  private lastDraw = 0;
  private idle = 0;
  private slowmo = 0;
  private dead = false;

  private reported = false;

  constructor(host: HTMLElement, seed: number, weapon: WeaponId, setup: RunSetup, private onSync: () => void, private onOver: (r: GameRunner) => void, onStick: (s: StickView | null) => void,
    /** Zwischenstand sichern */
    private onSave: (r: GameRunner) => void,
    /** Vor dem ersten Tick einer Welle: Steht noch eine Szene an? Dann wartet das Spiel */
    private waits: (g: OmageddonEngine) => boolean, resume?: { inputs: number[]; frames: number }) {
    const past = resume && new Replay(seed, weapon, resume.inputs, resume.frames, setup);
    this.game = past ? past.game : new OmageddonEngine(seed, weapon, setup);
    if (resume) {
      this.inputs = [...resume.inputs];
      this.paused = true;
      this.restoring = 0;
    }
    this.input = new MoveInput(host, onStick, () => !this.paused && !this.held && this.game.phase === "wave");
    // Grafik abgestürzt (zu wenig Speicher, App gewechselt): Stand sichern und anhalten, bis das Bild wieder da ist
    this.renderer.onLost = () => {
      if (this.restoring !== null) return;
      this.onSave(this);
      if (this.game.phase === "wave") this.setPaused(true);
    };
    void Promise.all([this.renderer.init(host, this.game.waveDef(1).room, this.game.endless ? "alles" : this.game.custom ? "geschichte" : this.game.scenarioId), past && this.restore(past)]).then(() => {
      if (this.dead) return;
      this.last = performance.now();
      // Wiederhergestellter Lauf, der schon zu Ende war: Wertung nachholen
      this.report();
      this.raf = requestAnimationFrame(this.frame);
    });
  }

  /** Rechnet einen unterbrochenen Lauf in kleinen Stücken nach */
  private async restore(past: Replay): Promise<void> {
    for (let done = false; !done && !this.dead;) {
      const until = performance.now() + RESTORE_MS;
      while (!done && performance.now() < until) done = past.step(60);
      this.restoring = past.progress;
      this.onSync();
      await new Promise((r) => setTimeout(r));
    }
    if (this.dead) return;
    this.game.drainEvents();
    this.restoring = null;
    this.paused = this.game.phase === "wave";
    this.onSync();
  }

  async restart(seed: number, weapon: WeaponId, setup: RunSetup): Promise<void> {
    // Anderes Szenario als eben (neuer Wochenlauf): erst dessen Bilder
    await loadTextures(setup.endless ? "alles" : setup.custom ? "geschichte" : setup.scenario ?? "haus");
    if (this.dead) return;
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
    if (this.paused === p || this.restoring !== null) return;
    this.paused = p;
    this.acc = 0;
    this.input.reset();
    this.onSync();
  }

  /** Wartet auf eine Szene der Geschichte */
  get held(): boolean {
    const g = this.game;
    return g.phase === "wave" && g.waveTicks === g.waveLength && this.waits(g);
  }

  /** Aktion in Laden/Levelauswahl. Liefert, ob sie erlaubt war. */
  send(cmd: number): boolean {
    const ok = this.apply(cmd);
    if (cmd >= Cmd.Buy && cmd !== Cmd.NextWave && cmd !== Cmd.Forfeit) gameAudio.play(!ok ? "no" : cmd >= Cmd.Merge && cmd < Cmd.Sell ? "merge" : "buy");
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
      const s = e.type === "program" ? (e.works ? "program" : "fizzle") : SOUNDS[e.type];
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
    if (!this.paused && !this.held) {
      dt = Math.min(MAX_CATCHUP, ms / STEP_MS);
      if (this.slowmo > 0) { this.slowmo -= dt; dt *= 0.35; }
      if (phase === "wave") {
        this.acc += dt;
        let steps = 0;
        const before = Math.ceil(this.game.waveTicks / 60);
        while (this.acc >= 1 && steps++ < MAX_CATCHUP && this.game.phase === "wave") {
          const dir = this.input.dir();
          if (dir !== this.game.moveDir) this.apply(dir);
          this.game.tick();
          this.acc -= 1;
        }
        if (this.acc >= 1) this.acc = 0;
        const second = Math.ceil(this.game.waveTicks / 60);
        if (second < before && second > 0 && second * 60 <= FINALE && this.game.phase === "wave") {
          gameAudio.countdown(second);
          // Zahl und Glocke gleichzeitig
          this.lastSync = 0;
        }
        this.flush();
        this.report();
      }
    }
    if (phase === "wave" && !this.paused) this.renderer.adapt(this.fps, ms);
    const changed = this.game.phase !== phase;
    // Hinter Levelaufstieg und Küchentisch ist vom Raum kaum etwas zu sehen: seltener zeichnen, damit die Menüs flüssig bleiben
    this.idle += dt;
    const every = phase === "levelup" ? MENU_DRAW_MS : phase === "shop" ? SHOP_DRAW_MS : 0;
    if (changed || now - this.lastDraw >= every) {
      this.renderer.draw(this.game, this.game.phase === "wave" ? this.acc : 1, this.idle);
      this.idle = 0;
      this.lastDraw = now;
    }
    if (changed || (phase === "wave" && !this.paused && now - this.lastSave > SAVE_MS + this.inputs.length * SAVE_MS_PER_INPUT)) {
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
