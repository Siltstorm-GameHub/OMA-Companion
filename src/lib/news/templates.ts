/**
 * Textbausteine der Community-News — ohne KI: Jede Folie hat mehrere Formulierungen, eine Regel
 * wählt die passende Stimmung (Rekord, Flaute, knapp …) und ein fester Zufallswert je Ausgabe
 * die Variante. Dieselbe Ausgabe liest sich darum bei jedem Öffnen gleich, die nächste anders.
 * Reine Funktionen — getestet in templates.test.ts.
 */

/** Kleiner, stabiler Hash (FNV-1a) → nicht-negative Ganzzahl. */
export function hashSeed(seed: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Wählt eine Variante abhängig vom Seed (Ausgabe + Folie). */
export function pick<T>(seed: string, variants: readonly T[]): T {
  if (variants.length === 0) throw new Error("pick: keine Varianten");
  return variants[hashSeed(seed) % variants.length];
}

/** Ersetzt {platzhalter} durch Werte; unbekannte bleiben stehen. */
export function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (all, key: string) => (key in vars ? String(vars[key]) : all));
}

export const fmt = (n: number) => n.toLocaleString("de-DE");

/** "Anna", "Anna und Ben", "Anna, Ben und Cem" */
export function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} und ${names[names.length - 1]}`;
}

/** Plural: plural(1, "Event", "Events") → "1 Event" */
export function plural(n: number, one: string, many: string): string {
  return `${fmt(n)} ${n === 1 ? one : many}`;
}

/** Stimmung einer Zahl im Vergleich zum Vorzeitraum. */
export type Trend = "record" | "up" | "same" | "down" | "none";

export function trendOf(now: number, before: number | null | undefined): Trend {
  if (before === null || before === undefined) return "none";
  if (before === 0) return now > 0 ? "record" : "same";
  const ratio = now / before;
  if (ratio >= 1.5) return "record";
  if (ratio > 1.05) return "up";
  if (ratio >= 0.95) return "same";
  return "down";
}

// ── Formulierungen ────────────────────────────────────────────────────────────

export const T = {
  coverTitle: ["Das war der {month}", "Rückblick: {month}", "Der {month} bei OMA", "So lief der {month}"],
  coverText: [
    "Siege, Pokale, Clips und was in der Gaming-Welt los war.",
    "Alles Wichtige aus der Community – in ein paar Folien.",
    "Wer hat abgeräumt? Was kommt als Nächstes? Hier steht's.",
  ],
  numbersTitle: {
    record: ["Rekordmonat!", "So viel war noch nie los", "Volle Hütte im {month}"],
    up:     ["Es wird mehr", "Ordentlich was los", "Die Community wächst"],
    same:   ["Konstant stark", "Ein solider Monat", "Wie gewohnt: viel los"],
    down:   ["Ein ruhigerer Monat", "Kurz durchgeatmet", "Etwas ruhiger – aber nicht still"],
    none:   ["Der Monat in Zahlen", "Was alles los war", "Zahlen, bitte!"],
  },
  winnersTitle: {
    one:  ["{names} holt den Sieg", "Sieg für {names}", "{names} ganz oben"],
    many: ["Die Sieger des Monats", "Wer ganz oben stand", "Treppchen-Zeit"],
  },
  winnersText: [
    "{count} abgeschlossene Events mit Sieger.",
    "Gratulation an alle auf dem Treppchen!",
    "Wer holt sich als Nächstes den Titel?",
  ],
  trophyNew:      ["{names} schnappt sich den Wanderpokal", "Neuer Halter: {names}", "Der Pokal wandert zu {names}"],
  trophyDefended: ["{names} verteidigt zum {n}. Mal!", "{names} gibt ihn nicht her", "Pokal bleibt bei {names}"],
  trophyText:     ["Pokal „{trophy}“", "Wer holt ihn ab? Pokal „{trophy}“", "Pokal „{trophy}“ – heiß begehrt"],
  rankingTitle:   ["Die Rangliste des {month}", "Wer am meisten gepunktet hat", "Top 3 im {month}"],
  rankingText:    ["Rang-Punkte, die im {month} dazukamen.", "Gezählt werden nur die Punkte dieses Monats.", "Nächsten Monat geht's von vorn los."],
  clipVoting:     ["Clip des Monats: Jetzt abstimmen!", "Welcher Clip gewinnt?", "Eure Stimme zählt"],
  clipVotingText: ["{count} Clips stehen zur Wahl – fürs Abstimmen gibt's Münzen.", "Abstimmen bis {until}. Jede Stimme bringt Münzen."],
  clipWinner:     ["Der Clip des Monats", "Das ist euer Lieblingsclip", "Gewinner-Clip"],
  recordTitle:    ["Rekorde & Bestwerte", "Das war stark", "Ausreißer nach oben"],
  spotlightNew:   ["Willkommen an Bord!", "Neu dabei", "Frische Gesichter"],
  spotlightNewText: ["{count} neue Mitglieder im {month}. Sagt mal Hallo!", "Schön, dass ihr da seid."],
  spotlightPick:  ["Mitglied im Spotlight", "Diesmal im Rampenlicht", "Spotlight auf …"],
  spotlightPickText: ["Im {month} bei {events} dabei gewesen.", "Danke fürs Dabeisein im {month}!"],
  reportTitle:    ["Aus der Redaktion", "Frisch aus der Redaktion", "Lesetipp des Monats"],
  pollTitle:      ["Die Community hat entschieden", "Ihr habt abgestimmt", "Umfrage des Monats"],
  gamesFree:      ["Gratis abstauben", "Kostenlos zocken", "Geschenkt!"],
  gamesUpdates:   ["Neues aus euren Spielen", "Updates, die ihr kennen solltet", "Was sich in euren Games tut"],
  gamesMore:      ["Was die Gaming-Welt bewegt", "Gerade angesagt", "Neu & angesagt"],
  outlookTitle:   ["Das kommt als Nächstes", "Schon vorgemerkt?", "Ausblick"],
  outlookText:    ["Jetzt anmelden und dabei sein.", "Plätze sind begrenzt – schnell sein lohnt sich."],
  appTitle:       ["{count} Neuerungen in der App", "Frisch in der App: {count} Neuerungen", "Die App hat zugelegt"],
  appText:        ["Was sich im {month} getan hat.", "Gebaut für euch – oft aus euren Ideen."],
  milestonesTitle: ["Meilensteine im {month}", "Darauf stoßen wir an", "Gemeinsam geschafft"],
  milestonesText: ["Kleine und große Erfolge der Community.", "Das habt ihr zusammen erreicht."],
  outroTitle:     ["Bis nächsten Monat!", "Danke fürs Dabeisein!", "Das war's – vorerst"],
  outroText:      ["Spielt mit, fiebert mit, seid dabei.", "Wir sehen uns beim nächsten Event."],
} as const;
