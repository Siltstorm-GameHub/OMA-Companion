/**
 * Platzierungs-Verlauf einer Reihe als Animation (Teil des Reels im Teilen-Dialog). Reine Rechenlogik,
 * client-sicher: Die Route api/share/series/<id>/race liefert RaceData, gezeichnet wird in
 * components/share/race-canvas.ts.
 */

export interface RacePerson {
  name:   string;
  /** data-URI (fremde Adressen würden den Canvas für die Aufnahme sperren) */
  avatar: string | null;
  me:     boolean;
}

export interface RaceData {
  title:    string;
  /** z.B. "Saison 2" */
  subtitle: string;
  accent:   string;
  finished: boolean;
  qr:       string | null;
  link:     string;
  people:   RacePerson[];
  /** Stand nach jedem gespielten Termin; people[i] = Index in people, nach Platz sortiert */
  steps:    { label: string; rows: { p: number; points: number; rank: number }[] }[];
}

export const RACE_INTRO = 1.2;
export const RACE_OUTRO = 3.5;

/** Sekunden je Termin: lange Reihen laufen schneller, damit das Video kurz bleibt */
export function raceStepSeconds(steps: number): number {
  return Math.min(1.8, Math.max(0.55, 20 / Math.max(1, steps - 1)));
}

export function raceSeconds(steps: number): number {
  return RACE_INTRO + Math.max(0, steps - 1) * raceStepSeconds(steps) + RACE_OUTRO;
}

export interface RaceItem {
  p:      number;
  /** Zeile von oben (0 = Platz 1), während eines Wechsels dazwischen */
  slot:   number;
  alpha:  number;
  points: number;
  rank:   number;
  /** Gewonnene (+) oder verlorene (−) Plätze gegenüber dem Termin davor; null = neu dabei */
  delta:  number | null;
}

export interface RaceState { step: number; items: RaceItem[]; max: number; moving: boolean; outro: boolean }

const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

/** Zustand zum Zeitpunkt t (Sekunden). visible = sichtbare Zeilen; ist die eigene Person weiter hinten, bekommt sie die letzte. */
export function raceState(data: Pick<RaceData, "people" | "steps">, t: number, visible: number): RaceState {
  const n = data.steps.length;
  const len = raceStepSeconds(n);
  const pos = Math.max(0, Math.min(n - 1, (t - RACE_INTRO) / len));
  const from = Math.min(n - 1, Math.floor(pos));
  const to = Math.min(n - 1, from + 1);
  // Erst bewegen, dann kurz stehen lassen
  const k = from === to ? 0 : ease(Math.min(1, (pos - from) / 0.7));
  const moving = k > 0 && k < 1;
  const step = k > 0 ? to : from;

  const slotsOf = (i: number) => {
    const rows = data.steps[i].rows;
    const meRow = rows.find(r => data.people[r.p].me);
    const meBelow = !!meRow && meRow.rank > visible;
    const top = meBelow ? visible - 1 : visible;
    return new Map(rows.map(r => {
      const own = meBelow && r === meRow;
      const slot = own ? visible - 1 : r.rank - 1;
      return [r.p, { ...r, slot: own || slot < top ? slot : visible, shown: own || slot < top }] as const;
    }));
  };
  const a = slotsOf(from), b = slotsOf(to);
  const before = step > 0 ? new Map(data.steps[step - 1].rows.map(r => [r.p, r.rank])) : null;

  const items: RaceItem[] = [];
  for (const p of new Set([...a.keys(), ...b.keys()])) {
    const x = a.get(p), y = b.get(p);
    if (!x?.shown && !y?.shown) continue;
    const sx = x?.slot ?? visible, sy = y?.slot ?? visible;
    const ax = x?.shown ? 1 : 0, ay = y?.shown ? 1 : 0;
    const alpha = ax + (ay - ax) * k;
    if (alpha <= 0) continue;
    const target = k > 0 ? y ?? x! : x ?? y!;
    const prev = before?.get(p);
    items.push({
      p, slot: sx + (sy - sx) * k, alpha,
      points: (x?.points ?? 0) + ((y?.points ?? x?.points ?? 0) - (x?.points ?? 0)) * k,
      rank: target.rank,
      delta: prev === undefined ? null : prev - target.rank,
    });
  }
  items.sort((i, j) => i.slot - j.slot);
  return { step, items, max: Math.max(1, ...items.map(i => i.points)), moving, outro: t >= raceSeconds(n) - RACE_OUTRO };
}
