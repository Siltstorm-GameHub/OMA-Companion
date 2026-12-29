import { prisma } from "@/lib/prisma";
import { hasMinRole } from "@/lib/roles";
import { gameKeysMatch, gameNameKey } from "@/lib/games/slug";

/**
 * Ergebniserkennung in der Desktop-App "OMA Hub Studio": Je Spiel wird einmal festgelegt, wo auf dem
 * Ergebnis-Bildschirm Spielstand, Platzierung oder Punkte stehen. Die App liest dann nur diese Stellen
 * (Windows-Texterkennung, lokal auf dem PC) und schlägt das Ergebnis im Melde-Dialog vor.
 *
 * Bereiche sind relativ zum Bild (0..1) angegeben, damit sie für jede Auflösung desselben Seitenverhältnisses passen.
 *
 * Arten:
 *  - duel:  Spielstand links/rechts (1 gegen 1)
 *  - ffa:   Platzierung/Punkte (ältere App-Versionen; neue Apps kalibrieren stattdessen "stats")
 *  - stats: Stat-Werte wie Kills, Schaden, Platzierung – für alle Formate außer 1 gegen 1 (FFA, Durchschnittswerte,
 *           Stat-Punkte). Entweder "fixed" (eigene Zusammenfassung, jeder Wert an fester Stelle) oder "board"
 *           (Scoreboard mit allen Spielern: Tabelle + Spalten; die App sucht die Zeile über den Namen im Spiel).
 *
 * Je Spiel kann es eine Kalibrierung pro Art geben. Gespeichert wird alles in einer Zeile je Spiel:
 * { v: 2, byKind: { duel?, ffa?, stats? }, meta, history, hits } (ältere Zeilen enthalten direkt eine einzelne Kalibrierung).
 *  - meta:    wer eine Art zuletzt gespeichert hat und wann
 *  - history: die letzten Fassungen je Art (zum Wiederherstellen)
 *  - hits:    wie oft die Art beim Melden benutzt wurde und wie oft der Spieler die erkannten Werte noch geändert hat
 *
 * win (nur stats): Sieg als Stat-Wert, z. B. „Match Win“ – wer im Siegerteam war, bekommt 1, sonst 0. Abgeleitet aus den
 * Punkten beider Teams (own/enemy) oder einer Sieg/Niederlage-Anzeige (outcome); team = Zeilen des eigenen Teams im
 * Scoreboard (damit die App beim Eintragen der ganzen Lobby weiß, wer zu welchem Team gehört).
 *
 * anchor "center": Die Anzeige des Spiels bleibt bei anderen Seitenverhältnissen mittig (die App rechnet die Rahmen
 * dann für 21:9, 16:10, 4:3 … um). Ohne anchor gilt die Kalibrierung nur für das gleiche Seitenverhältnis.
 *
 * Varianten (variants): Manche Spiele zeigen das Ergebnis je nach Spielerzahl (Rocket League 1v1/2v2/3v3) oder
 * Spielverlauf (Overwatch: breitere Anzeige mit mehr Fähigkeiten) an anderer Stelle. Die Kalibrierung selbst ist die
 * erste Variante, weitere stehen in variants (gleiche Art und gleicher Bildschirm-Typ, eigene Rahmen). Die App probiert
 * alle und nimmt die, die am meisten liest; players = Spieler im Match, bei denen die Variante zuerst probiert wird.
 * Ältere Apps kennen variants nicht und lesen weiter nur die erste.
 *
 * Beschriftungen als Anker (label / labels): Zu einem Wert kann eine Beschriftung in der Nähe markiert werden (z. B.
 * „ELIMS“ über der Zahl). Findet die App diese Beschriftung woanders im Bild, verschiebt sie den Rahmen des Werts um
 * denselben Abstand – so passt die Kalibrierung auch, wenn die Anzeige wandert.
 */

export type Region = { x: number; y: number; w: number; h: number };
export type CalibrationKind = "duel" | "ffa" | "stats";
export const CALIBRATION_KINDS: CalibrationKind[] = ["duel", "ffa", "stats"];
export type Label = { text: string; region: Region }; // Beschriftung neben einem Wert (Anker)
export type StatField = { name: string; region: Region; label?: Label };
export type CalibrationData = {
  v: 1;
  kind: CalibrationKind;
  aspect: number; // Breite / Höhe des Bildschirms, auf dem kalibriert wurde
  regions: Partial<Record<"scoreLeft" | "scoreRight" | "outcome" | "placement" | "score", Region>>;
  mineSide?: "left" | "right" | "outcome"; // Duell: Wo steht der eigene Stand? "outcome" = über Sieg/Niederlage bestimmen
  anchor?: "center"; // Anzeige bleibt bei anderen Seitenverhältnissen mittig
  // nur stats:
  layout?: "fixed" | "board";
  fields?: StatField[]; // fixed: Bereich des Werts · board: Spalte (über die ganze Tabellenhöhe)
  board?: Region; // board: die ganze Tabelle inkl. Spielernamen
  win?: WinConfig; // Sieg als Stat-Wert (z. B. „Match Win“)
  labels?: Partial<Record<RegionKey, Label>>; // Duell/Platzierung: Beschriftungen als Anker je Bereich
  name?: string; // Name der Variante (z. B. „3v3“, „Spätes Spiel“)
  players?: number; // Variante zuerst probieren, wenn das Match so viele Spieler hat
  variants?: CalibrationData[]; // weitere Varianten (nur in der obersten Ebene)
};
type RegionKey = "scoreLeft" | "scoreRight" | "outcome" | "placement" | "score";
export type WinConfig = { field: string; own?: Region; enemy?: Region; outcome?: Region; team?: Region };
export type StoredCalibrations = Partial<Record<CalibrationKind, CalibrationData>>;

const MAX_STAT_FIELDS = 12;
export const MAX_VARIANTS = 8; // inklusive der ersten
const statName = (v: unknown) => (typeof v === "string" ? v.replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 40) : "");
const statKey = (v: string) => v.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "");

const REGION_KEYS = ["scoreLeft", "scoreRight", "outcome", "placement", "score"] as const;

function parseRegion(r: unknown): Region | null {
  if (!r || typeof r !== "object") return null;
  const o = r as Record<string, unknown>;
  const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v * 10000) / 10000 : NaN);
  const x = n(o.x), y = n(o.y), w = n(o.w), h = n(o.h);
  if ([x, y, w, h].some(Number.isNaN)) return null;
  if (x < 0 || y < 0 || w < 0.004 || h < 0.004 || x + w > 1.0001 || y + h > 1.0001) return null;
  return { x, y, w, h };
}

function parseLabel(input: unknown): Label | undefined {
  if (input == null) return undefined;
  const o = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const text = statName(o.text);
  const region = parseRegion(o.region);
  if (!text || !statKey(text) || !region) throw new Error("Eine Beschriftung (Anker) ist ungültig – bitte neu markieren.");
  return { text, region };
}

/** Prüft und säubert die Daten aus der App (wirft mit verständlicher Meldung) – inklusive Varianten. */
export function parseCalibration(input: unknown): CalibrationData {
  const data = parseVariant(input);
  const o = input as Record<string, unknown>;
  if (o.variants == null) return data;
  if (!Array.isArray(o.variants)) throw new Error("Varianten sind ungültig.");
  if (o.variants.length > MAX_VARIANTS - 1) throw new Error(`Höchstens ${MAX_VARIANTS} Varianten je Spiel.`);
  const variants: CalibrationData[] = [];
  const names = new Set([statKey(data.name ?? "")]);
  o.variants.forEach((raw, i) => {
    let v: CalibrationData;
    try { v = parseVariant(raw); } catch (err) { throw new Error(`Variante ${i + 2}: ${(err as Error).message}`); }
    if (v.kind !== data.kind) throw new Error(`Variante ${i + 2}: andere Art als die erste Variante.`);
    if ((v.layout ?? "fixed") !== (data.layout ?? "fixed")) throw new Error(`Variante ${i + 2}: anderer Bildschirm-Typ als die erste Variante.`);
    const k = statKey(v.name ?? "");
    if (k && names.has(k)) throw new Error(`Der Variantenname „${v.name}“ ist doppelt.`);
    names.add(k);
    variants.push(v);
  });
  return variants.length ? { ...data, variants } : data;
}

function parseVariant(input: unknown): CalibrationData {
  const data = parseOne(input);
  const o = input as Record<string, unknown>;
  const name = statName(o.name);
  if (name) data.name = name;
  const players = Number(o.players);
  if (Number.isInteger(players) && players >= 1 && players <= 100) data.players = players;
  if (data.kind !== "stats" && o.labels && typeof o.labels === "object") {
    const src = o.labels as Record<string, unknown>;
    const labels: Partial<Record<RegionKey, Label>> = {};
    for (const k of REGION_KEYS) {
      if (!data.regions[k] || src[k] == null) continue;
      labels[k] = parseLabel(src[k]);
    }
    if (Object.keys(labels).length) data.labels = labels;
  }
  return data;
}

function parseOne(input: unknown): CalibrationData {
  if (!input || typeof input !== "object") throw new Error("Keine Kalibrierung übergeben.");
  const o = input as Record<string, unknown>;
  const kind = CALIBRATION_KINDS.includes(o.kind as CalibrationKind) ? o.kind as CalibrationKind : null;
  if (!kind) throw new Error("Art fehlt (Duell oder Stat-Werte).");
  const aspect = typeof o.aspect === "number" && o.aspect > 0.5 && o.aspect < 5 ? Math.round(o.aspect * 1000) / 1000 : null;
  if (!aspect) throw new Error("Seitenverhältnis fehlt.");
  const src = (o.regions && typeof o.regions === "object" ? o.regions : {}) as Record<string, unknown>;
  const regions: CalibrationData["regions"] = {};
  for (const k of REGION_KEYS) {
    if (src[k] == null) continue;
    const r = parseRegion(src[k]);
    if (!r) throw new Error(`Bereich „${k}“ ist ungültig.`);
    regions[k] = r;
  }
  const anchor = o.anchor === "center" ? { anchor: "center" as const } : {};
  if (kind === "stats") return { ...parseStats(o, aspect), ...anchor };
  const data: CalibrationData = { v: 1, kind, aspect, regions, ...anchor };
  if (kind === "duel") {
    if (!regions.scoreLeft || !regions.scoreRight) throw new Error("Für ein Duell braucht es beide Zahlen (links und rechts).");
    const side = o.mineSide === "left" || o.mineSide === "right" || o.mineSide === "outcome" ? o.mineSide : "left";
    if (side === "outcome" && !regions.outcome) throw new Error("Für „über Sieg/Niederlage bestimmen“ fehlt der Bereich für Sieg/Niederlage.");
    data.mineSide = side;
    delete regions.placement;
    delete regions.score;
  } else {
    if (!regions.placement && !regions.score) throw new Error("Bitte mindestens Platzierung oder Punkte markieren.");
    delete regions.scoreLeft;
    delete regions.scoreRight;
  }
  return data;
}

function parseStats(o: Record<string, unknown>, aspect: number): CalibrationData {
  const layout = o.layout === "board" ? "board" : "fixed";
  const raw = Array.isArray(o.fields) ? o.fields : [];
  if (raw.length > MAX_STAT_FIELDS) throw new Error(`Höchstens ${MAX_STAT_FIELDS} Werte.`);
  const fields: StatField[] = [];
  const seen = new Set<string>();
  for (const f of raw) {
    const name = statName((f as Record<string, unknown>)?.name);
    if (!name || !statKey(name)) throw new Error("Jeder Wert braucht einen Namen (z. B. „Kills“).");
    if (seen.has(statKey(name))) throw new Error(`„${name}“ ist doppelt.`);
    seen.add(statKey(name));
    const region = parseRegion((f as Record<string, unknown>)?.region);
    if (!region) throw new Error(`Der Bereich für „${name}“ ist ungültig.`);
    const label = parseLabel((f as Record<string, unknown>)?.label);
    fields.push(label ? { name, region, label } : { name, region });
  }
  const win = parseWin(o.win, layout, seen);
  if (!fields.length && !win) throw new Error("Bitte mindestens einen Wert markieren.");
  const data: CalibrationData = { v: 1, kind: "stats", aspect, regions: {}, layout, fields, ...(win ? { win } : {}) };
  if (layout === "board") {
    const board = parseRegion(o.board);
    if (!board) throw new Error("Für ein Scoreboard bitte die ganze Tabelle (mit den Spielernamen) markieren.");
    data.board = board;
  }
  return data;
}

function parseWin(input: unknown, layout: "fixed" | "board", taken: Set<string>): WinConfig | null {
  if (input == null) return null;
  if (typeof input !== "object") throw new Error("Sieg-Wert ist ungültig.");
  const w = input as Record<string, unknown>;
  const field = statName(w.field) || "Match Win";
  if (!statKey(field)) throw new Error("Der Sieg-Wert braucht einen Namen (z. B. „Match Win“).");
  if (taken.has(statKey(field))) throw new Error(`„${field}“ ist schon ein gelesener Wert – für den Sieg einen anderen Namen wählen.`);
  const out: WinConfig = { field };
  for (const k of ["own", "enemy", "outcome", "team"] as const) {
    if (w[k] == null) continue;
    if (k === "team" && layout !== "board") continue;
    const r = parseRegion(w[k]);
    if (!r) throw new Error("Ein Bereich für den Sieg-Wert ist ungültig.");
    out[k] = r;
  }
  if (Boolean(out.own) !== Boolean(out.enemy)) throw new Error("Für den Sieg-Wert bitte die Punkte beider Teams markieren.");
  if (!out.own && !out.outcome) throw new Error("Für den Sieg-Wert bitte die Punkte beider Teams oder die Sieg/Niederlage-Anzeige markieren.");
  return out;
}

export type KindMeta = { at: string; by: string };
export type HistoryEntry = { data: CalibrationData; at: string; by: string };
export type StoredRow = {
  byKind: StoredCalibrations;
  meta: Partial<Record<CalibrationKind, KindMeta>>;
  history: Partial<Record<CalibrationKind, HistoryEntry[]>>;
  hits: Partial<Record<CalibrationKind, { used: number; edited: number }>>;
  /** Vom KI-Modell gelesene Scoreboards: welche Spalte zu welchem Wert gehört (je Satz Überschriften). */
  columns?: ColumnLayout[];
};
/** fields: Wert -> Stelle der Spalte von rechts (0 = letzte Zahl), -1 = gibt es in dieser Tabelle nicht. */
export type ColumnLayout = { headers: string[]; fields: Record<string, number>; at: string; by: string };
const MAX_LAYOUTS = 12;
const MAX_LAYOUT_FIELDS = 40;

const layoutKey = (headers: string[]) => headers.map((h) => h.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "")).join("|");

/** Eingabe der App prüfen: { headers: ["E", "A", …], fields: { "Tode": 3 } }. Wirft eine verständliche Meldung. */
export function parseColumns(input: unknown): Pick<ColumnLayout, "headers" | "fields"> {
  const o = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const headers = (Array.isArray(o.headers) ? o.headers : []).map((h) => (typeof h === "string" ? h.replace(/[\u0000-\u001f<>]/g, "").trim() : ""));
  if (headers.length < 2 || headers.length > 40 || headers.some((h) => !h || h.length > 24)) throw new Error("Die Spaltenüberschriften sind ungültig.");
  const entries = o.fields && typeof o.fields === "object" && !Array.isArray(o.fields) ? Object.entries(o.fields as Record<string, unknown>) : [];
  if (!entries.length || entries.length > 20) throw new Error("Bitte mindestens einen Wert zuordnen.");
  const fields: Record<string, number> = {};
  for (const [raw, back] of entries) {
    const name = statName(raw);
    if (!name || !statKey(name) || ["__proto__", "constructor", "prototype"].includes(name)) throw new Error("Ein Wert hat keinen gültigen Namen.");
    if (typeof back !== "number" || !Number.isInteger(back) || back < -1 || back >= headers.length) throw new Error(`Die Spalte für „${name}“ ist ungültig.`);
    fields[name] = back;
  }
  return { headers, fields };
}

/** Spalten übernehmen: gleiche Überschriften werden ergänzt bzw. überschrieben, neueste zuerst. */
export function putColumns(row: StoredRow, input: Pick<ColumnLayout, "headers" | "fields">, by: string, now = new Date()): StoredRow {
  const key = layoutKey(input.headers);
  const list = row.columns ?? [];
  const prev = list.find((l) => layoutKey(l.headers) === key);
  // "Tode" und "tode" sind derselbe Wert: neue Fassung ersetzt die alte
  const fresh = new Set(Object.keys(input.fields).map(statKey));
  const kept = Object.entries(prev?.fields ?? {}).filter(([f]) => !fresh.has(statKey(f)));
  const fields = Object.fromEntries([...Object.entries(input.fields), ...kept].slice(0, MAX_LAYOUT_FIELDS));
  return { ...row, columns: [{ headers: input.headers, fields, at: now.toISOString(), by }, ...list.filter((l) => l !== prev)].slice(0, MAX_LAYOUTS) };
}
const MAX_HISTORY = 5;

/** Gespeicherte Zeile lesen: neues Format { v: 2, byKind, … } oder eine einzelne ältere Kalibrierung. */
export function readRow(json: string, fallback: KindMeta): StoredRow {
  const raw = JSON.parse(json) as Record<string, unknown>;
  const row: StoredRow = { byKind: {}, meta: {}, history: {}, hits: {} };
  if (!(raw && raw.v === 2 && raw.byKind && typeof raw.byKind === "object")) {
    const c = parseCalibration(raw);
    row.byKind[c.kind] = c;
    row.meta[c.kind] = fallback;
    return row;
  }
  const obj = (v: unknown) => (v && typeof v === "object" ? v as Record<string, unknown> : {});
  for (const [k, d] of Object.entries(obj(raw.byKind))) {
    if (!CALIBRATION_KINDS.includes(k as CalibrationKind)) continue;
    const kind = k as CalibrationKind;
    try { const c = parseCalibration(d); if (c.kind === kind) row.byKind[kind] = c; } catch { continue; }
    const m = obj(obj(raw.meta)[kind]);
    row.meta[kind] = typeof m.at === "string" && typeof m.by === "string" ? { at: m.at, by: m.by } : fallback;
    const h = obj(obj(raw.hits)[kind]);
    if (typeof h.used === "number") row.hits[kind] = { used: Math.max(0, h.used | 0), edited: Math.max(0, Number(h.edited) | 0) };
  }
  for (const [k, list] of Object.entries(obj(raw.history))) {
    if (!CALIBRATION_KINDS.includes(k as CalibrationKind) || !Array.isArray(list)) continue;
    const entries: HistoryEntry[] = [];
    for (const e of list.slice(0, MAX_HISTORY)) {
      const o = obj(e);
      try { entries.push({ data: parseCalibration(o.data), at: String(o.at ?? ""), by: String(o.by ?? "") }); } catch { /* überspringen */ }
    }
    if (entries.length) row.history[k as CalibrationKind] = entries;
  }
  for (const l of Array.isArray(raw.columns) ? raw.columns.slice(0, MAX_LAYOUTS) : []) {
    const o = obj(l);
    try { (row.columns ??= []).push({ ...parseStoredColumns(o), at: String(o.at ?? ""), by: String(o.by ?? "") }); } catch { /* überspringen */ }
  }
  return row;
}
/** Gespeichert dürfen es mehr Werte sein als in einer einzelnen Eingabe. */
function parseStoredColumns(o: Record<string, unknown>) {
  const all = Object.entries(o.fields && typeof o.fields === "object" ? o.fields : {}).slice(0, MAX_LAYOUT_FIELDS);
  const fields: Record<string, number> = {};
  let headers: string[] = [];
  for (let i = 0; i === 0 || i < all.length; i += 20) {
    const part = parseColumns({ headers: o.headers, fields: Object.fromEntries(all.slice(i, i + 20)) });
    headers = part.headers;
    Object.assign(fields, part.fields);
  }
  return { headers, fields };
}

export const writeRow = (row: StoredRow) => JSON.stringify({ v: 2, ...row });

/** Eine Art ersetzen: die bisherige Fassung kommt in den Verlauf, die Trefferquote beginnt neu.
 *  Stat-Werte lösen die alte Platzierung/Punkte-Kalibrierung ab (die App rechnet sie um). */
export function putKind(row: StoredRow, data: CalibrationData, by: string, now = new Date()): StoredRow {
  const next: StoredRow = { ...row, byKind: { ...row.byKind }, meta: { ...row.meta }, history: { ...row.history }, hits: { ...row.hits } };
  const prev = row.byKind[data.kind] ?? (data.kind === "stats" ? row.byKind.ffa : undefined);
  const prevMeta = row.meta[data.kind] ?? (data.kind === "stats" ? row.meta.ffa : undefined);
  if (prev && prevMeta) next.history[data.kind] = [{ data: prev, at: prevMeta.at, by: prevMeta.by }, ...(row.history[data.kind] ?? [])].slice(0, MAX_HISTORY);
  next.byKind[data.kind] = data;
  next.meta[data.kind] = { at: now.toISOString(), by };
  delete next.hits[data.kind];
  if (data.kind === "stats") { delete next.byKind.ffa; delete next.meta.ffa; delete next.hits.ffa; delete next.history.ffa; }
  return next;
}

/** Eine Art entfernen (Verlauf bleibt erhalten, falls sie später wiederhergestellt wird). */
export function removeKind(row: StoredRow, kind: CalibrationKind): StoredRow {
  const next: StoredRow = { ...row, byKind: { ...row.byKind }, meta: { ...row.meta }, history: { ...row.history }, hits: { ...row.hits } };
  delete next.byKind[kind];
  delete next.meta[kind];
  delete next.hits[kind];
  return next;
}

export function countUse(row: StoredRow, kind: CalibrationKind, edited: boolean): StoredRow {
  if (!row.byKind[kind]) return row;
  const h = row.hits[kind] ?? { used: 0, edited: 0 };
  return { ...row, hits: { ...row.hits, [kind]: { used: h.used + 1, edited: h.edited + (edited ? 1 : 0) } } };
}

/**
 * Namen und Schreibweisen aller Spiele, 10 Minuten im Speicher der Server-Instanz gehalten.
 * Die Desktop-App fragt Kalibrierungen regelmäßig ab – ohne Zwischenspeicher würde jedes Mal die ganze
 * Spieletabelle aus der Datenbank gelesen (Datenvolumen der Datenbank!).
 */
type GameName = { name: string; nameKey: string; aliases: string[] };
const GAME_NAMES_TTL_MS = 10 * 60 * 1000;
let gameNamesCache: { at: number; games: Promise<GameName[]> } | null = null;
export function cachedGameNames(): Promise<GameName[]> {
  if (!gameNamesCache || Date.now() - gameNamesCache.at > GAME_NAMES_TTL_MS) {
    const games = prisma.game.findMany({ select: { name: true, nameKey: true, aliases: true } });
    gameNamesCache = { at: Date.now(), games };
    games.catch(() => { gameNamesCache = null; }); // Fehler nicht zwischenspeichern
  }
  return gameNamesCache.games;
}

/** Spielname -> Schlüssel des bekannten Spiels ("RL" -> Schlüssel von "Rocket League"), sonst gameNameKey. */
export async function resolveGameKey(name: string | null | undefined): Promise<{ key: string; name: string } | null> {
  const k = gameNameKey(name ?? "");
  if (!k) return null;
  // meist genau der Name eines Spiels: eine Zeile über den eindeutigen Schlüssel
  const exact = await prisma.game.findUnique({ where: { nameKey: k }, select: { name: true, nameKey: true } });
  if (exact) return { key: exact.nameKey, name: exact.name };
  const games = await cachedGameNames();
  let hit = games.find((g) => g.nameKey === k) ?? games.find((g) => g.aliases.some((a) => gameNameKey(a) === k));
  if (!hit) {
    // anderer gängiger Name desselben Spiels ("Rainbow Six Siege" -> "Tom Clancy's Rainbow Six Siege") – nur wenn eindeutig
    const near = games.filter((g) => gameKeysMatch(g.nameKey, k) || g.aliases.some((a) => gameKeysMatch(gameNameKey(a), k)));
    if (near.length === 1) hit = near[0];
  }
  return hit ? { key: hit.nameKey, name: hit.name } : { key: k, name: String(name).trim() };
}

/** Beim Melden aus der App: Kalibrierung wurde benutzt (edited = Spieler hat erkannte Werte noch geändert). */
export async function recordCalibrationUse(gameName: string | null | undefined, kind: CalibrationKind, edited: boolean) {
  const g = await resolveGameKey(gameName);
  if (!g) return;
  const row = await prisma.studioResultCalibration.findUnique({ where: { gameKey: g.key }, select: { id: true, data: true, updatedAt: true, updatedById: true } });
  if (!row) return;
  try {
    const stored = readRow(row.data, { at: row.updatedAt.toISOString(), by: row.updatedById });
    const want: CalibrationKind = kind === "stats" && !stored.byKind.stats && stored.byKind.ffa ? "ffa" : kind;
    if (!stored.byKind[want]) return;
    await prisma.studioResultCalibration.update({ where: { id: row.id }, data: { data: writeRow(countUse(stored, want, edited)) } });
  } catch { /* Zählen ist nicht wichtig genug, um eine Meldung scheitern zu lassen */ }
}

/**
 * Wer darf kalibrieren? Moderatoren/Admins sowie alle, die Events oder Eventreihen verwalten
 * (Ersteller eines Events/einer Reihe — wie lib/roles.ts).
 */
export async function canCalibrate(user: { id: string; role: string } | null): Promise<boolean> {
  if (!user) return false;
  if (hasMinRole(user.role, "moderator")) return true;
  const [ownEvent, ownSeries] = await Promise.all([
    prisma.event.findFirst({ where: { createdById: user.id }, select: { id: true } }),
    prisma.eventSeries.findFirst({ where: { createdById: user.id }, select: { id: true } }),
  ]);
  return Boolean(ownEvent || ownSeries);
}
