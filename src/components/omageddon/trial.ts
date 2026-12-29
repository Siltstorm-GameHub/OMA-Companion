// OMAgeddon — Probelauf aus der Werkstatt: läuft nur im Browser, ohne Server und Wertung

import { campaignPrint, compileCampaign, type Campaign, type Story } from "@/lib/omageddon/campaign";
import { playBot } from "@/lib/omageddon/bot";
import { WEAPON_IDS, type HeroId, type WeaponId } from "@/lib/omageddon/data";
import type { StartedRun } from "@/lib/omageddon/service";
import { unlockedIds, type Progress } from "@/lib/omageddon/unlocks";
import { guestOn } from "@/lib/omageddon/weekly";

export interface Trial { /** Ab dieser Welle, 1 = von vorn */ from: number; danger: number }
const pause = () => new Promise((r) => setTimeout(r));
const TRIES = 12;

/** Bis zur gewünschten Welle spielt der Testspieler vor; weiter geht es am Küchentisch davor. null: Er hat es nicht geschafft */
export async function trialRun(story: Story, want: { hero: HeroId; weapon: WeaponId; danger: number }, progress: Progress, from: number): Promise<{ run: StartedRun; resume: { inputs: number[]; frames: number } | null } | null> {
  const run = (seed: number): StartedRun => ({ runId: `probe-${seed}`, seed, unlocked: unlockedIds(progress), ...want, scenario: "kaffeefahrt", mode: "workshop", guest: guestOn(new Date()), story });
  const seed = () => 1 + Math.floor(Math.random() * (2 ** 31 - 2));
  if (from <= 1) return { run: run(seed()), resume: null };
  const custom = compileCampaign(story.campaign);
  for (let i = 0; i < TRIES; i++) {
    const r = run(seed()), { game, inputs } = playBot(r.seed, r.weapon, 10, { hero: r.hero, unlocked: r.unlocked, danger: r.danger, custom, guest: r.guest }, from);
    if (game.phase === "shop") return { run: r, resume: { inputs, frames: game.frame } };
    await pause();
  }
  return null;
}

export interface Estimate { danger: number; wins: number; runs: number; /** Mittlere Spielzeit in Sekunden */ seconds: number; /** Verlorene Läufe: in welcher Welle Schluss war */ lost: number[] }
/** So schwer ist die Kampagne für den Testspieler: Altmeisterin mit wechselnden Startwaffen, nur Grundausstattung */
export async function estimate(c: Campaign, danger: number, runs: number, alive: () => boolean, onRun?: () => void): Promise<Estimate | null> {
  const custom = compileCampaign(c), weapons = WEAPON_IDS.slice(0, 3);
  const lost: number[] = [];
  let wins = 0, frames = 0;
  for (let i = 0; i < runs; i++) {
    const { game } = playBot(i * 7919 + 17, weapons[i % weapons.length], 14, { hero: "oma", unlocked: [], danger, custom });
    if (game.win) wins++; else lost.push(game.wave);
    frames += game.frame;
    await pause();
    if (!alive()) return null;
    onRun?.();
  }
  return { danger, wins, runs, seconds: Math.round(frames / runs / 60), lost };
}

const TESTED = "omageddon-werkstatt-getestet";
const readTested = (store: Storage): Record<string, string> => { try { const v: unknown = JSON.parse(store.getItem(TESTED) ?? "{}"); return v && typeof v === "object" ? (v as Record<string, string>) : {}; } catch { return {}; } };
/** Merkt sich im Browser, welchen Stand man zuletzt selbst probegespielt hat */
export function markTested(store: Storage, id: string, c: Campaign): void {
  try { store.setItem(TESTED, JSON.stringify({ ...readTested(store), [id]: campaignPrint(c) })); } catch { /* kein Speicher: dann fehlt nur der Hinweis */ }
}
/** „alt“: probegespielt, aber danach geändert */
export const testedState = (store: Storage, id: string, print: string): "nie" | "alt" | "ja" => { const p = readTested(store)[id]; return !p ? "nie" : p === print ? "ja" : "alt"; };
