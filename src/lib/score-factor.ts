/**
 * Multiplikator-Regeln (Skill-Index-Modus, coop_stats): multiplizieren die Stat-Punkte eines Spielers in
 * den EVENTPUNKTEN. Wovon ein Multiplikator abhängt, legt der Veranstalter frei fest:
 *
 *  - "choice": der Spieler wählt eine Option (Rolle, Schwierigkeitsgrad, Charakter, …), Faktor je Option
 *  - "yesno":  Haken (z.B. "Ohne Tod geschafft"), Faktor für Ja und Nein
 *  - "number": erreichte Zahl (Wellen, Level, …) — aus einer vorhandenen Statistik oder eigens abgefragt;
 *              Faktor nach Stufen ("ab 10 ×1,2") oder gleichmäßig ("+0,02 je Welle, höchstens ×2")
 *
 * Bei Auswahl und Ja/Nein darf der Faktor je Statistik verschieden sein (byField). Mehrere Regeln werden
 * miteinander multipliziert, optional mit einer Obergrenze für das Produkt (totalCap).
 *
 * Konfiguration: "scoreFactors" in EventSeries.seriesStatConfig (Standard der Reihe) bzw. in
 * Event.statConfigJson (ersetzt die der Reihe; leere Liste = in diesem Event aus).
 * Angabe des Spielers: als interner Marker "_f_<Regel-ID>" im statsJson des Eintrags (wie "_team"). Der Wert
 * ist immer ein Text, der keine Zahl ist (Options-ID, "yes"/"no", "n20"), damit ihn keine Stat-Auswertung
 * mitzählt. Eingetragene Werte bleiben unverändert: Sie passen weiter zum Screenshot, und Statistiken,
 * Community-Ziele und die Reihentabelle rechnen ohne Multiplikator.
 */
import { formatDecimal } from "./format-number";

/** Faktor, wahlweise mit Abweichungen je Statistik */
export type FactorValue = { factor: number; byField?: Record<string, number> };
export type ScoreFactorOption = FactorValue & { id: string; label: string };
export type FactorKind = "choice" | "yesno" | "number";
export type NumberRule = {
  /** Zahl aus dieser Statistik nehmen — fehlt = der Spieler gibt sie eigens an */
  stat?: string;
  mode: "tiers" | "linear";
  /** Ab dieser Zahl gilt der Faktor; unter der kleinsten Stufe ×1 */
  tiers: { from: number; factor: number }[];
  /** linear: Zuschlag je 1 (negativ = Abzug), gezählt erst über "above", höchstens "max" */
  per: number;
  above: number;
  max: number;
};
export type ScoreFactor = {
  id: string;
  /** Wovon der Multiplikator abhängt, z.B. "Rolle", "Wellen" */
  name: string;
  kind: FactorKind;
  /** choice */
  options: ScoreFactorOption[];
  /** yesno */
  yesNo?: { yes: FactorValue; no: FactorValue };
  /** number */
  number?: NumberRule;
  /** Nur diese Stats multiplizieren — fehlt = alle eingetragenen Stats */
  fields?: string[];
  /** Obergrenze für alle Regeln zusammen; steht nur an der ersten Regel (totalCap/withTotalCap) */
  totalCap?: number;
};

export const SCORE_FACTOR_FORMAT = "coop_stats";
export const FACTOR_KEY_PREFIX = "_f_";
export const MAX_FACTOR_OPTIONS = 30;
export const MAX_FACTOR_RULES = 10;
export const MAX_FACTOR = 100;
const MAX_NUMBER = 1_000_000;

export function factorKey(f: Pick<ScoreFactor, "id">): string {
  return FACTOR_KEY_PREFIX + f.id;
}

/** Neue ID; beginnt mit einem Buchstaben, damit sie nirgends als Zahl durchgeht */
export function newFactorId(): string {
  return "x" + Math.random().toString(36).slice(2, 10);
}

export const DEFAULT_NUMBER_RULE: NumberRule = { mode: "tiers", tiers: [{ from: 10, factor: 1.2 }, { from: 20, factor: 1.5 }], per: 0.02, above: 0, max: 2 };
export const DEFAULT_YES_NO = { yes: { factor: 1.5 }, no: { factor: 1 } };

// ── Prüfen ───────────────────────────────────────────────────────────────────

const cleanId = (v: unknown) => (typeof v === "string" && /^[a-z][a-z0-9]{0,15}$/i.test(v) ? v : null);
const obj = (v: unknown) => (v && typeof v === "object" ? v as Record<string, unknown> : {});
const text = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 40) : "");
/** Zahl auf 2 (bzw. 4) Nachkommastellen im erlaubten Bereich — null, wenn keine brauchbare Zahl */
function num(v: unknown, min: number, max: number, digits = 2): number | null {
  if (v === null || v === undefined || v === "") return null;
  const p = 10 ** digits, n = Math.round(Number(v) * p) / p;
  return Number.isFinite(n) && n >= min ? Math.min(n, max) : null;
}

function cleanValue(raw: unknown): FactorValue | null {
  const r = obj(raw);
  const factor = num(r.factor, 0, MAX_FACTOR);
  if (factor === null) return null;
  const byField: Record<string, number> = {};
  for (const [k, v] of Object.entries(obj(r.byField)).slice(0, 40)) {
    const n = num(v, 0, MAX_FACTOR);
    if (n !== null && k) byField[k] = n;
  }
  return { factor, ...(Object.keys(byField).length > 0 && { byField }) };
}

function cleanNumberRule(raw: unknown): NumberRule | null {
  const r = obj(raw);
  const byFrom = new Map<number, number>();
  for (const t of (Array.isArray(r.tiers) ? r.tiers : []).slice(0, MAX_FACTOR_OPTIONS)) {
    const from = num(obj(t).from, 0, MAX_NUMBER), factor = num(obj(t).factor, 0, MAX_FACTOR);
    if (from !== null && factor !== null) byFrom.set(from, factor);
  }
  const tiers = [...byFrom].map(([from, factor]) => ({ from, factor })).sort((a, b) => a.from - b.from);
  const mode = r.mode === "linear" ? "linear" : "tiers";
  const per = num(r.per, -MAX_FACTOR, MAX_FACTOR, 4) ?? 0;
  if (mode === "tiers" ? tiers.length === 0 : per === 0) return null;
  const stat = typeof r.stat === "string" ? r.stat.trim() : "";
  return { ...(stat && { stat }), mode, tiers, per, above: num(r.above, 0, MAX_NUMBER) ?? 0, max: num(r.max, 0, MAX_FACTOR) ?? MAX_FACTOR };
}

/** Prüft die Regeln aus Formular/API. Unvollständige Regeln und Optionen fallen weg. */
export function sanitizeScoreFactors(raw: unknown): ScoreFactor[] {
  if (!Array.isArray(raw)) return [];
  const out: ScoreFactor[] = [];
  let cap: number | null = null;
  for (const item of raw.slice(0, MAX_FACTOR_RULES)) {
    const r = obj(item);
    cap ??= num(r.totalCap, 0.01, MAX_FACTOR);
    const id = cleanId(r.id), name = text(r.name);
    if (!id || !name || out.some(f => f.id === id)) continue;
    const rule: ScoreFactor = { id, name, kind: r.kind === "number" || r.kind === "yesno" ? r.kind : "choice", options: [] };
    if (rule.kind === "choice") {
      for (const item2 of (Array.isArray(r.options) ? r.options : []).slice(0, MAX_FACTOR_OPTIONS)) {
        const o = obj(item2), oid = cleanId(o.id), label = text(o.label), value = cleanValue(o);
        if (oid && label && value && !rule.options.some(x => x.id === oid)) rule.options.push({ id: oid, label, ...value });
      }
      if (rule.options.length === 0) continue;
    } else if (rule.kind === "yesno") {
      const yes = cleanValue(obj(r.yesNo).yes);
      if (!yes) continue;
      rule.yesNo = { yes, no: cleanValue(obj(r.yesNo).no) ?? { factor: 1 } };
    } else {
      const number = cleanNumberRule(r.number);
      if (!number) continue;
      rule.number = number;
    }
    const fields = Array.isArray(r.fields)
      ? [...new Set(r.fields.filter((f): f is string => typeof f === "string").map(f => f.trim()).filter(Boolean))]
      : [];
    if (fields.length > 0) rule.fields = fields;
    out.push(rule);
  }
  return withTotalCap(out, cap);
}

/** Für API-Routen, die eine komplette Stat-Konfiguration übernehmen: "scoreFactors" darin prüfen */
export function withSanitizedFactors<T>(cfg: T): T {
  if (!cfg || typeof cfg !== "object" || !("scoreFactors" in cfg)) return cfg;
  return { ...cfg, scoreFactors: sanitizeScoreFactors((cfg as { scoreFactors?: unknown }).scoreFactors) };
}

/** Eigene Regeln eines Events (statConfigJson): null = keine eigenen, es gelten die der Reihe */
export function ownScoreFactors(json: string | null | undefined): ScoreFactor[] | null {
  if (!json) return null;
  try {
    const cfg = JSON.parse(json) as { scoreFactors?: unknown } | null;
    return Array.isArray(cfg?.scoreFactors) ? sanitizeScoreFactors(cfg.scoreFactors) : null;
  } catch { return null; }
}

/** Obergrenze für alle Regeln zusammen, null = keine */
export function totalCap(factors: ScoreFactor[]): number | null {
  return factors.find(f => f.totalCap !== undefined)?.totalCap ?? null;
}
export function withTotalCap(factors: ScoreFactor[], cap: number | null): ScoreFactor[] {
  return factors.map((f, i) => {
    const { totalCap: _old, ...rest } = f;
    void _old;
    return i === 0 && cap !== null ? { ...rest, totalCap: cap } : rest;
  });
}

// ── Rechnen ──────────────────────────────────────────────────────────────────

/** Muss der Spieler etwas angeben? Nein, wenn die Zahl aus einer Statistik kommt. */
export function needsInput(f: ScoreFactor): boolean {
  return !(f.kind === "number" && f.number?.stat);
}

const numberMarker = (v: unknown): number | null => {
  if (typeof v !== "string" || !/^n\d+(\.\d+)?$/.test(v)) return null;
  return Math.min(Number(v.slice(1)), MAX_NUMBER);
};

export function numberFactor(r: NumberRule, value: number): number {
  if (r.mode === "linear") {
    return Math.round(Math.max(0, Math.min(r.max, 1 + r.per * Math.max(0, value - r.above))) * 10000) / 10000;
  }
  let factor = 1, best = -Infinity;
  for (const t of r.tiers) if (value >= t.from && t.from > best) { best = t.from; factor = t.factor; }
  return factor;
}

/** Was für diesen Eintrag gilt: Beschriftung ("Supporter", "Wellen 20") und Faktor — null, wenn die Angabe fehlt */
export function resolveFactor(f: ScoreFactor, stats: Record<string, unknown> | null | undefined): (FactorValue & { label: string }) | null {
  const marker = stats?.[factorKey(f)];
  if (f.kind === "yesno") {
    if (!f.yesNo || (marker !== "yes" && marker !== "no")) return null;
    return { ...f.yesNo[marker], label: `${f.name}: ${marker === "yes" ? "ja" : "nein"}` };
  }
  if (f.kind === "number") {
    if (!f.number) return null;
    const value = f.number.stat ? Number(stats?.[f.number.stat] ?? 0) || 0 : numberMarker(marker);
    return value === null ? null : { factor: numberFactor(f.number, value), label: `${f.name} ${formatDecimal(value, 2)}` };
  }
  return f.options.find(o => o.id === marker) ?? null;
}

/** Regeln, zu denen in diesem Eintrag die Angabe fehlt */
export function missingFactors(factors: ScoreFactor[], stats: Record<string, unknown> | null | undefined): ScoreFactor[] {
  return factors.filter(f => !resolveFactor(f, stats));
}

/** Multiplikator eines Stat-Felds für einen Eintrag (fehlende Angabe ×1), samt Obergrenze */
export function multiplierFor(field: string, factors: ScoreFactor[], stats: Record<string, unknown>): number {
  let m = 1;
  for (const f of factors) {
    if (f.fields?.length && !f.fields.includes(field)) continue;
    const v = resolveFactor(f, stats);
    if (v) m *= v.byField?.[field] ?? v.factor;
  }
  return Math.min(m, totalCap(factors) ?? Infinity);
}

/** Angaben aus beliebigen Eingabedaten übernehmen — nur gültige zu den eingestellten Regeln */
export function pickFactorChoices(factors: ScoreFactor[], raw: unknown): Record<string, string> {
  const src = obj(raw);
  const out: Record<string, string> = {};
  for (const f of factors) {
    const key = factorKey(f);
    if (needsInput(f) && resolveFactor(f, src)) out[key] = src[key] as string;
  }
  return out;
}

/** Nur die "_f_…"-Marker eines gespeicherten Eintrags */
export function factorMarkers(statsJson: string | null | undefined): Record<string, string> {
  if (!statsJson?.includes(FACTOR_KEY_PREFIX)) return {};
  try {
    return Object.fromEntries(Object.entries(JSON.parse(statsJson) as Record<string, unknown>)
      .filter((e): e is [string, string] => e[0].startsWith(FACTOR_KEY_PREFIX) && typeof e[1] === "string"));
  } catch { return {}; }
}

// ── Beschreiben ──────────────────────────────────────────────────────────────

/** "×1,5" */
export function formatFactor(n: number): string {
  return `×${formatDecimal(n, 2)}`;
}

/** "×1,5" bzw. "Kills ×2, sonst ×1" */
export function formatFactorValue(v: FactorValue, f?: Pick<ScoreFactor, "fields">): string {
  const own = Object.entries(v.byField ?? {}).filter(([k, n]) => n !== v.factor && (!f?.fields?.length || f.fields.includes(k)));
  if (own.length === 0) return formatFactor(v.factor);
  return [...own.map(([k, n]) => `${k} ${formatFactor(n)}`), `sonst ${formatFactor(v.factor)}`].join(", ");
}

/** Regel als Zeilen "Supporter → ×1,3" / "ab 10 → ×1,2" */
export function describeRule(f: ScoreFactor): { label: string; value: string }[] {
  if (f.kind === "yesno" && f.yesNo) {
    return [{ label: "Ja", value: formatFactorValue(f.yesNo.yes, f) }, { label: "Nein", value: formatFactorValue(f.yesNo.no, f) }];
  }
  if (f.kind === "number" && f.number) {
    const r = f.number;
    if (r.mode === "tiers") return r.tiers.map(t => ({ label: `ab ${formatDecimal(t.from, 2)}`, value: formatFactor(t.factor) }));
    const step = `${r.per > 0 ? "+" : "−"}${formatDecimal(Math.abs(r.per), 4)}`;
    return [{ label: r.above > 0 ? `je 1 über ${formatDecimal(r.above, 2)}` : "je 1", value: r.per > 0 && r.max < MAX_FACTOR ? `${step}, höchstens ${formatFactor(r.max)}` : step }];
  }
  return f.options.map(o => ({ label: o.label, value: formatFactorValue(o, f) }));
}

/** Regel in einer Zeile: "Rolle: Tank ×1 · Supporter ×1,3" */
export function ruleSummary(f: ScoreFactor): string {
  return `${f.name}: ${describeRule(f).map(r => `${r.label} ${r.value}`).join(" · ")}${f.fields?.length ? ` (nur ${f.fields.join(", ")})` : ""}`;
}
