/**
 * Platzierungs-Verlauf einer Reihe oder eines Events als Animation (Teil des Reels im Teilen-Dialog). Reine Rechenlogik,
 * client-sicher: Die Route api/share/<kind>/<id>/race liefert RaceData, gezeichnet wird in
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
  /** Kleinerer Wert ist besser (z.B. Ø Platz) */
  low:      boolean;
  /** Was die Zahl rechts bedeutet, z.B. "Punkte" */
  unit:     string;
  people:   RacePerson[];
  /** Stand nach jedem Termin bzw. Match; p = Index in people, in Tabellenreihenfolge. total = alle in der Wertung */
  steps:    { label: string; total: number; rows: { p: number; points: number; rank: number }[] }[];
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

export interface RaceState { step: number; items: RaceItem[]; max: number; min: number; moving: boolean; outro: boolean }

const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

/** Zwischen welchen Ständen die Animation zum Zeitpunkt t steht; k = 0–1 dazwischen */
export function racePosition(t: number, n: number): { from: number; to: number; k: number; step: number; outro: boolean } {
  const pos = Math.max(0, Math.min(n - 1, (t - RACE_INTRO) / raceStepSeconds(n)));
  const from = Math.min(n - 1, Math.floor(pos));
  const to = Math.min(n - 1, from + 1);
  // Erst bewegen, dann kurz stehen lassen
  const k = from === to ? 0 : ease(Math.min(1, (pos - from) / 0.7));
  return { from, to, k, step: k > 0 ? to : from, outro: t >= raceSeconds(n) - RACE_OUTRO };
}

/** Zustand zum Zeitpunkt t (Sekunden). visible = sichtbare Zeilen; ist die eigene Person weiter hinten, bekommt sie die letzte. */
export function raceState(data: { people: { me: boolean }[]; steps: Pick<RaceData["steps"][number], "rows">[] }, t: number, visible: number): RaceState {
  const { from, to, k, step, outro } = racePosition(t, data.steps.length);
  const moving = k > 0 && k < 1;

  const slotsOf = (i: number) => {
    const rows = data.steps[i].rows;
    // Die Zeile folgt der Tabellenreihenfolge, nicht dem Platz: Der kann geteilt sein
    const meAt = rows.findIndex(r => data.people[r.p].me);
    const meBelow = meAt >= visible;
    const top = meBelow ? visible - 1 : visible;
    return new Map(rows.map((r, i) => {
      const own = meBelow && i === meAt;
      const slot = own ? visible - 1 : i;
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
  const points = items.map(i => i.points);
  return { step, items, max: Math.max(Number.EPSILON, ...points), min: Math.min(...points), moving, outro };
}

export interface JourneyState {
  /** Eigener Platz je Stand; null = da noch nicht in der Wertung */
  ranks: (number | null)[];
  step:  number;
  /** Wie weit der Weg gezeichnet ist, in Ständen (2.5 = zwischen drittem und viertem) */
  pos:   number;
  rank:  number | null;
  points: number;
  total: number;
  /** Gewonnene (+) oder verlorene (−) Plätze gegenüber dem Stand davor */
  delta: number | null;
  outro: boolean;
}

/** Eigener Weg durch dieselben Stände; null, wenn die eigene Person nicht vorkommt */
export function journeyState(data: { people: { me: boolean }[]; steps: Pick<RaceData["steps"][number], "rows" | "total">[] }, t: number): JourneyState | null {
  const me = data.people.findIndex(p => p.me);
  const mine = data.steps.map(s => s.rows.find(r => r.p === me));
  if (me < 0 || mine.every(r => !r)) return null;
  const { from, k, to, step, outro } = racePosition(t, data.steps.length);
  const a = mine[from]?.points ?? 0, b = mine[to]?.points ?? a;
  const now = mine[step], prev = step > 0 ? mine[step - 1] : undefined;
  return {
    ranks: mine.map(r => r?.rank ?? null), step, pos: from + k, outro,
    rank: now?.rank ?? null, points: a + (b - a) * k, total: data.steps[step].total,
    delta: now && prev ? prev.rank - now.rank : null,
  };
}
