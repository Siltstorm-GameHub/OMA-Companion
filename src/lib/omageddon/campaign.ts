// ============================================
// OMAgeddon — Kampagnen aus der Werkstatt
// ============================================
// Eine Workshop-Kampagne besteht nur aus Texten und einer Auswahl vorhandener Räume, Gegner und Endgegner. Dauer, Menge und
// Werte kommen aus den Wellen von Kapitel 1: So bleibt jede Kampagne schaffbar und für den Server schnell nachzuspielen.
// Browser und Server bauen daraus mit `compileCampaign` dieselben Wellen. Ändert sich dabei etwas, muss GAME_VERSION steigen
// (campaign.test.ts schlägt an). Ohne Datenbank; gespeichert wird in campaigns.ts.

import { DANGERS, ENEMIES, firstWave, HERO_IDS, MAX_DANGER, ROOMS, SCENARIOS, type EnemyKind, type RoomId, type ScenarioDef, type WaveDef } from "./data";
import type { SceneAt, Speaker, StoryLine, StoryScene } from "./story";

export type CampaignLength = "kurz" | "lang";
export type Crowd = "ruhig" | "normal" | "voll";
export interface CampaignWave { /** Zusätzlich zu den Bugs, die immer dabei sind */ kinds: EnemyKind[]; crowd: Crowd; /** Ansage vor der Welle */ line: string; /** Leer: der Gegenspieler */ by: string }
export interface CampaignScene { title: string; lines: StoryLine[] }
/** Immer für zehn Wellen gespeichert: Wer die Länge umstellt, verliert nichts */
export interface Campaign {
  title: string;
  story: string;
  /** Name, unter dem der Gegenspieler die Ansagen macht */
  villain: string;
  /** Endbildschirm nach dem Sieg */
  won: string;
  length: CampaignLength;
  /** Echtes Event, von dem die Geschichte erzählt. Fehlt es, gibt es keine Verknüpfung */
  eventId?: string;
  /** Sitzen die Gründer in den Räumen aus Kapitel 1? */
  founders: boolean;
  /** Je Abschnitt (SECTIONS) */
  rooms: RoomId[];
  bosses: [EnemyKind, EnemyKind];
  waves: CampaignWave[];
  /** In der Reihenfolge von SCENE_SLOTS; ohne Zeilen fällt die Szene weg */
  scenes: CampaignScene[];
}
/** Was Spiel und Server von einer veröffentlichten Kampagne brauchen */
export interface Story { id: string; version: number; campaign: Campaign }

export const LIMITS = { title: 50, story: 300, villain: 24, won: 200, waveLine: 90, by: 24, sceneTitle: 40, text: 150, lines: 8, kinds: 4, bossKinds: 2, /** Zeichen je Kampagne, bevor überhaupt gelesen wird */ json: 60_000 };
export const WAVES = 10;
export const waveCount = (length: CampaignLength): number => (length === "kurz" ? 5 : WAVES);
/** Wellen, die am selben Ort spielen */
export const SECTIONS: [number, number][] = [[1, 3], [4, 5], [6, 8], [9, 10]];
export const SCENE_SLOTS: SceneAt[] = [1, 4, 5, 6, 9, 10, "sieg"];
export const usedSlots = (length: CampaignLength): SceneAt[] => SCENE_SLOTS.filter((at) => at === "sieg" || at <= waveCount(length));
export const usedSections = (length: CampaignLength): [number, number][] => SECTIONS.filter(([from]) => from <= waveCount(length));
/** Welle 5 und 10 */
export const isBossWave = (wave: number): boolean => wave % 5 === 0;

/** Endgegner haben feste Plätze: Ihr Leben ist auf Welle 5 bzw. 10 abgestimmt. ALLY kommt dazu, sobald Kapitel 2 für alle offen ist */
export const BOSS_CHOICE: [EnemyKind[], EnemyKind[]] = [["barista", "mixer"], ["rabatto"]];
const KINDS = (Object.keys(ENEMIES) as EnemyKind[]).filter((k) => !ENEMIES[k].boss && k !== "bug" && k !== "sock");
/** Diese Gegner darf es in der Welle geben: wie im Endlos-Modus höchstens eine Welle früher als in den Kapiteln */
export const kindsFor = (wave: number): EnemyKind[] => KINDS.filter((k) => firstWave(k) <= wave + 1);
export const maxKinds = (wave: number): number => (isBossWave(wave) ? LIMITS.bossKinds : LIMITS.kinds);

const CROWD: Record<Crowd, number> = { ruhig: 0.8, normal: 1, voll: 1.2 };
export const CROWDS = Object.keys(CROWD) as Crowd[];
/** ALLY fehlt, solange Mitglieder ihn noch nicht kennen */
export const SPEAKERS: Speaker[] = ["erzaehler", ...HERO_IDS, "mia", "rabatto", "barista", "mixer"];
export const MOODS = ["normal", "level", "low"] as const;
export const PICTURES = ["freunde", "alle", "hirsch"] as const;

// ── Anlegen und lesen ──

const TEMPLATE = SCENARIOS.kaffeefahrt.waves;

export function newCampaign(title = "", length: CampaignLength = "kurz"): Campaign {
  return {
    title, story: "", villain: "RABATTO", won: "", length, founders: true,
    rooms: ["reisebus", "raststaette", "kurpark", "verkaufssaal"], bosses: ["barista", "rabatto"],
    waves: TEMPLATE.map((w, i) => ({ kinds: (Object.keys(w.mix) as EnemyKind[]).filter((k) => k !== "bug").slice(0, maxKinds(i + 1)), crowd: "normal", line: "", by: "" })),
    scenes: SCENE_SLOTS.map(() => ({ title: "", lines: [] })),
  };
}

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw => (v && typeof v === "object" ? (v as Raw) : {});
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const text = (v: unknown, max: number): string => (typeof v === "string" ? v.replace(/[\s\u0000-\u001f\u007f]+/g, " ").trim().slice(0, max) : "");
const oneOf = <T>(v: unknown, all: readonly T[], or: T): T => (all.includes(v as T) ? (v as T) : or);

/** Macht aus allem, was von außen kommt, eine gültige Kampagne: Unbekanntes fällt weg, zu Langes wird gekürzt */
export function cleanCampaign(raw: unknown): Campaign {
  const o = obj(raw), base = newCampaign(), waves = list(o.waves), rooms = list(o.rooms), scenes = list(o.scenes), bosses = list(o.bosses), eventId = typeof o.eventId === "string" && /^[\w-]{1,40}$/.test(o.eventId) ? o.eventId : undefined;
  return {
    title: text(o.title, LIMITS.title), story: text(o.story, LIMITS.story), villain: text(o.villain, LIMITS.villain) || base.villain, won: text(o.won, LIMITS.won),
    length: oneOf(o.length, ["kurz", "lang"] as const, "kurz"), ...(eventId && { eventId }), founders: o.founders !== false,
    rooms: base.rooms.map((r, i) => oneOf(rooms[i], Object.keys(ROOMS) as RoomId[], r)),
    bosses: [oneOf(bosses[0], BOSS_CHOICE[0], base.bosses[0]), oneOf(bosses[1], BOSS_CHOICE[1], base.bosses[1])],
    waves: base.waves.map((_, i) => {
      const w = obj(waves[i]), kinds = list(w.kinds);
      return { kinds: kindsFor(i + 1).filter((k) => kinds.includes(k)).slice(0, maxKinds(i + 1)), crowd: oneOf(w.crowd, CROWDS, "normal"), line: text(w.line, LIMITS.waveLine), by: text(w.by, LIMITS.by) };
    }),
    scenes: SCENE_SLOTS.map((_, i) => {
      const s = obj(scenes[i]);
      return {
        title: text(s.title, LIMITS.sceneTitle),
        lines: list(s.lines).slice(0, LIMITS.lines).map(obj).map((l) => {
          const mood = oneOf(l.mood, MOODS, "normal"), picture = PICTURES.find((p) => p === l.picture);
          return { who: oneOf(l.who, SPEAKERS, "erzaehler"), text: text(l.text, LIMITS.text), ...(mood !== "normal" && { mood }), ...(picture && { picture }) };
        }),
      };
    }),
  };
}

/** Gespeicherten Text lesen; Unlesbares ergibt eine leere Kampagne */
export function readCampaign(json: string): Campaign {
  try { return cleanCampaign(JSON.parse(json)); } catch { return newCampaign(); }
}

const slotName = (at: SceneAt): string => (at === "sieg" ? "nach dem Sieg" : `vor Welle ${at}`);

/** Stelle in der Werkstatt: Grunddaten, Testen, Szene, Welle oder Raum (Nummer aus SECTIONS) */
export type Spot = "daten" | "test" | "ssieg" | `s${number}` | `w${number}` | `r${number}`;
export const sceneSpot = (at: SceneAt): Spot => (at === "sieg" ? "ssieg" : `s${at}`);
export function isSpot(v: unknown, length: CampaignLength): v is Spot {
  return typeof v === "string" && (v === "daten" || v === "test" || usedSlots(length).some((at) => sceneSpot(at) === v) || usedSections(length).some((_, i) => v === `r${i}`) || Array.from({ length: waveCount(length) }, (_, i) => `w${i + 1}`).includes(v));
}
export interface Problem { text: string; /** Dort lässt es sich beheben */ spot: Spot; /** Eingabefeld (data-field) */ field?: string }

/** Was vor dem Veröffentlichen noch fehlt. `secret`: Mitglieder kennen ALLY noch nicht */
export function findProblems(c: Campaign, secret: boolean): Problem[] {
  const out: Problem[] = [], slots = usedSlots(c.length);
  if (c.title.length < 3) out.push({ text: "Gib der Kampagne einen Titel mit mindestens 3 Zeichen.", spot: "daten", field: "title" });
  if (!c.story) out.push({ text: "Schreib eine kurze Beschreibung.", spot: "daten", field: "story" });
  const scenes = c.scenes.map((s, i) => ({ ...s, at: SCENE_SLOTS[i] })).filter((s) => slots.includes(s.at));
  if (!scenes.some((s) => s.lines.length > 0)) out.push({ text: "Erzähl mindestens eine Szene.", spot: "s1" });
  for (const s of scenes) {
    if (!s.lines.length) continue;
    const spot = sceneSpot(s.at), empty = s.lines.findIndex((l) => !l.text);
    if (!s.title) out.push({ text: `Der Szene ${slotName(s.at)} fehlt ein Titel.`, spot, field: "scene-title" });
    if (empty >= 0) out.push({ text: `In der Szene ${slotName(s.at)} ist eine Zeile leer.`, spot, field: `line-${empty}` });
  }
  if (!c.won) out.push({ text: "Schreib den Text für den Endbildschirm nach dem Sieg.", spot: "ssieg", field: "won" });
  if (secret) {
    const spoils = (v: unknown) => /\b(ALLY|HELFI)\b/.test(JSON.stringify(v)), wave = c.waves.findIndex(spoils), scene = c.scenes.findIndex(spoils);
    if (spoils(c)) {
      // Kann auch in gerade nicht benutzten Wellen oder Szenen stehen: Dann führt der Hinweis zu den Grunddaten, dort lässt sich die Länge umstellen
      const at: Spot = spoils(c.won) ? "ssieg" : scene >= 0 && slots.includes(SCENE_SLOTS[scene]) ? sceneSpot(SCENE_SLOTS[scene]) : wave >= 0 && wave < waveCount(c.length) ? `w${wave + 1}` : "daten";
      out.push({ text: "ALLY ist für Mitglieder noch ein Geheimnis. Nimm den Namen heraus, bis Kapitel 2 für alle offen ist.", spot: at });
    }
  }
  return out;
}
export const campaignProblems = (c: Campaign, secret: boolean): string[] => findProblems(c, secret).map((p) => p.text);

/** Kurzer Fingerabdruck: Hat sich der Inhalt seit dem letzten Test oder der Veröffentlichung geändert? */
export function campaignPrint(c: Campaign): string {
  let h = 5381;
  for (const ch of JSON.stringify(cleanCampaign(c))) h = (Math.imul(h, 33) ^ ch.codePointAt(0)!) >>> 0;
  return h.toString(36);
}
/** Wie viele Szenen schon Text haben */
export const scenesDone = (c: Campaign): [number, number] => { const all = usedSlots(c.length); return [all.filter((at) => c.scenes[SCENE_SLOTS.indexOf(at)].lines.some((l) => l.text)).length, all.length]; };

// ── Fürs Spiel ──

export function compileCampaign(c: Campaign): ScenarioDef {
  const waves = TEMPLATE.slice(0, waveCount(c.length)).map((t, i): WaveDef => {
    const n = i + 1, w = c.waves[i], mix: WaveDef["mix"] = { bug: 6 };
    // Einzelgänger (Waschmaschine, Rollkoffer) bleiben selten
    for (const k of w.kinds) mix[k] = ENEMIES[k].group > 9 ? 1 : 2;
    const line = w.line || undefined;
    return {
      room: c.rooms[SECTIONS.findIndex(([, to]) => n <= to)], seconds: t.seconds, every: t.every, size: [t.size[0] * CROWD[w.crowd], t.size[1] * CROWD[w.crowd]], mix,
      ...(isBossWave(n) && { boss: c.bosses[n / 5 - 1] }), ...(line && { line }), ...(line && w.by && { by: w.by }),
    };
  });
  const last = ENEMIES[waves.at(-1)!.boss!].name, taunts = c.waves.slice(0, waves.length).filter((w) => w.line && !w.by).map((w) => w.line);
  return {
    name: c.title || "Ohne Titel", story: c.story, status: "offen", villain: c.villain, taunts: taunts.length ? taunts : ["Traust du dich?"],
    hardest: c.length === "lang" ? DANGERS[MAX_DANGER - 1].text : "Alles auf einmal: viel mehr Gegner, die viel mehr aushalten.",
    end: { beaten: `Geschafft! ${last} ist besiegt.`, survived: "Geschafft! Alle Wellen überstanden.", won: c.won },
    endlessLines: [], waves, friends: c.founders,
  };
}

export const campaignScenes = (c: Campaign): StoryScene[] =>
  usedSlots(c.length).flatMap((at) => { const s = c.scenes[SCENE_SLOTS.indexOf(at)]; return s.lines.length ? [{ at, ...s }] : []; });

// ── Kennungen ──

/** So steht die Kampagne bei Bestwerten und im offenen Lauf, dort mit Fassung: „w:abc@3“ */
export const storyKey = (id: string): string => `w:${id}`;
export const runKey = (id: string, version: number): string => `${storyKey(id)}@${version}`;
export function parseRunKey(key: string): { id: string; version: number } | null {
  const m = /^w:([a-z0-9-]{1,40})@(\d{1,6})$/i.exec(key);
  return m && { id: m[1], version: Number(m[2]) };
}
