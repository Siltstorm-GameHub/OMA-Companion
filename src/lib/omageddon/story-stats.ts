// OMAgeddon-Werkstatt — wie viele Mitglieder eine Geschichte gespielt und geschafft haben
// Kommt ganz aus den Bestwerten und dem Fortschritt, die ohnehin gespeichert werden. Abgebrochene Läufe und Probeläufe fehlen.

import { prisma } from "@/lib/prisma";
import { storyKey } from "./campaign";
import { parseProgress } from "./unlocks";

export interface StoryStats { /** Mitglieder mit mindestens einem gewerteten Lauf */ players: number; winners: number; /** Höchste geschaffte Stufe, 0 = keine */ topDanger: number; /** Wer noch nicht gewonnen hat, kam im besten Lauf meist bis hierher */ stuckAt: number | null }

const PREFIX = storyKey("");

export async function getStoryStats(): Promise<Record<string, StoryStats>> {
  const [runs, players] = await Promise.all([
    prisma.omageddonScenario.findMany({ where: { scenario: { startsWith: PREFIX } }, select: { userId: true, scenario: true, bestWave: true } }),
    // Nur Mitglieder, die schon eine Geschichte gewonnen haben
    prisma.omageddonPlayer.findMany({ where: { progressJson: { contains: '"stories":{"' } }, select: { userId: true, progressJson: true } }),
  ]);
  const won = new Map(players.map((p) => [p.userId, parseProgress(p.progressJson, []).stories])), out: Record<string, StoryStats> = {}, lost: Record<string, number[]> = {};
  for (const r of runs) {
    const id = r.scenario.slice(PREFIX.length), danger = won.get(r.userId)?.[id] ?? 0, s = (out[id] ??= { players: 0, winners: 0, topDanger: 0, stuckAt: null });
    s.players++;
    if (danger > 0) { s.winners++; s.topDanger = Math.max(s.topDanger, danger); } else (lost[id] ??= []).push(r.bestWave);
  }
  for (const [id, waves] of Object.entries(lost)) out[id].stuckAt = waves.sort((a, b) => a - b)[Math.floor((waves.length - 1) / 2)];
  return out;
}

/** Eine Zeile für die Karte in der Werkstatt */
export function storyStatsShort(s: StoryStats | undefined): string {
  if (!s) return "Noch hat sie niemand gespielt";
  return `${s.players} gespielt, ${s.winners} geschafft${s.stuckAt ? `. Sonst war meist in Welle ${s.stuckAt} Schluss` : ""}`;
}
