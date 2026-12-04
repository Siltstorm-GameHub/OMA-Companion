import type { YearReview } from "./year-review";

/**
 * Folien des Story-Modus "Mein Jahr bei OMA" (app/(dashboard)/profile/rueckblick/story) — reine
 * Funktion, getestet in year-story.test.ts. Dieselben Folien rendert die Bildkarte einzeln
 * (lib/share-card/cards.tsx, Karte "year" mit ?s=<key>), damit jede Folie teilbar ist.
 * Folien ohne Inhalt (z. B. keine Wanderpokale) fallen weg.
 */

export type StorySlideKey =
  | "intro" | "events" | "wins" | "rank" | "games" | "wanderpokale" | "voice" | "coins" | "extras" | "outro";

export interface StorySlide {
  key:     StorySlideKey;
  /** Kleine Zeile oben, z. B. "DEINE EVENTS". */
  kicker:  string;
  /** Große Zahl (wird hochgezählt) bzw. großer Text. */
  value?:  number;
  /** Text statt Zahl (z. B. Lieblingsspiel). */
  big?:    string;
  /** Zeile direkt unter der großen Zahl, z. B. "Events gespielt". */
  label:   string;
  /** Weitere Zeilen, erscheinen nacheinander. */
  lines:   string[];
  /** Akzentfarbe der Folie. */
  accent:  string;
  /** Rangliste (Spiele). */
  list?:   string[];
  /** Wanderpokal-Schlüssel (Embleme). */
  trophies?: { key: string; defenses: number }[];
  /** Teilbar als eigene Bildkarte? */
  shareable: boolean;
}

export const MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];

const fmt = (n: number) => n.toLocaleString("de-DE");

export function buildStorySlides(r: YearReview, name: string): StorySlide[] {
  const slides: StorySlide[] = [];
  slides.push({
    key: "intro", kicker: `MEIN JAHR ${r.year}`, big: String(r.year), label: `Hey ${name}!`,
    lines: ["Das war dein Jahr bei OMA.", "Bereit?"], accent: "#2dd4bf", shareable: false,
  });

  if (r.eventsAttended > 0) {
    const lines = [r.eventsAttended >= 52 ? "Mehr als eins pro Woche – stark!" : r.eventsAttended >= 12 ? "Im Schnitt jeden Monat dabei." : "Jedes einzelne zählt."];
    if (r.busiestMonth) lines.push(`Am meisten los war im ${MONTHS[r.busiestMonth.month - 1]}: ${r.busiestMonth.count} ${r.busiestMonth.count === 1 ? "Event" : "Events"}.`);
    slides.push({ key: "events", kicker: "DEINE EVENTS", value: r.eventsAttended, label: r.eventsAttended === 1 ? "Event gespielt" : "Events gespielt", lines, accent: "#2dd4bf", shareable: true });
  }

  if (r.eventWins > 0 || r.tournamentsPlayed > 0) {
    const lines: string[] = [];
    if (r.tournamentsPlayed > 0) lines.push(`${fmt(r.tournamentsPlayed)} ${r.tournamentsPlayed === 1 ? "Turnier" : "Turniere"} gespielt${r.tournamentWins > 0 ? `, ${fmt(r.tournamentWins)} davon gewonnen` : ""}.`);
    lines.push(r.eventWins > 0 ? "Ganz oben auf dem Treppchen." : "Der erste Sieg wartet schon.");
    slides.push({ key: "wins", kicker: "DEINE SIEGE", value: r.eventWins, label: r.eventWins === 1 ? "Sieg" : "Siege", lines, accent: "#fbbf24", shareable: true });
  }

  if (r.rankPointsEarned > 0) {
    slides.push({
      key: "rank", kicker: "DEIN AUFSTIEG", value: r.rankPointsEarned, label: "Rang-Punkte dazugewonnen",
      lines: [`Von ${fmt(r.rankPointsStart)} auf ${fmt(r.rankPointsEnd)} Punkte.`], accent: "#a78bfa", shareable: true,
    });
  }

  if (r.topGames.length > 0) {
    slides.push({
      key: "games", kicker: "DEIN LIEBLINGSSPIEL", big: r.topGames[0], label: "am häufigsten gespielt",
      lines: r.topGames.length > 1 ? ["Dahinter:"] : [], list: r.topGames.slice(1, 3), accent: "#60a5fa", shareable: true,
    });
  }

  if (r.wanderpokale.length > 0) {
    const defenses = r.wanderpokale.reduce((n, w) => n + w.defenses, 0);
    slides.push({
      key: "wanderpokale", kicker: "DEINE WANDERPOKALE", value: r.wanderpokale.length, label: r.wanderpokale.length === 1 ? "Wanderpokal geholt" : "Wanderpokale geholt",
      lines: defenses > 0 ? [`Und ${fmt(defenses)}× erfolgreich verteidigt.`] : ["Wer holt ihn dir als Nächstes ab?"],
      trophies: r.wanderpokale.map(w => ({ key: w.trophy, defenses: w.defenses })), accent: "#fbbf24", shareable: true,
    });
  }

  if (r.voiceHoursEstimate > 0) {
    slides.push({
      key: "voice", kicker: "IM VOICE", value: r.voiceHoursEstimate, label: r.voiceHoursEstimate === 1 ? "Stunde zusammen" : "Stunden zusammen",
      lines: [r.messagesEstimate > 0 ? `Dazu rund ${fmt(r.messagesEstimate)} Nachrichten.` : "Quatschen gehört dazu."], accent: "#34d399", shareable: true,
    });
  }

  if (r.coinsEarned > 0) {
    slides.push({
      key: "coins", kicker: "DEINE MÜNZEN", value: r.coinsEarned, label: "Münzen verdient",
      lines: r.biggestWin ? [`Größter Gewinn: +${fmt(r.biggestWin.amount)} – ${r.biggestWin.reason}`] : [], accent: "#f59e0b", shareable: true,
    });
  }

  const extras: string[] = [];
  if (r.lul) extras.push(`${fmt(r.lul.points)} LuL-Punkte an ${r.lul.spieltage} Spieltagen${r.lul.wins > 0 ? `, ${r.lul.wins}× gewonnen` : ""}`);
  if (r.predictions) extras.push(`${r.predictions.correct} von ${r.predictions.total} Tipps richtig`);
  if (r.donationsTotal > 0) extras.push("Du hast die Community mit einer Spende unterstützt – danke!");
  if (extras.length > 0) {
    slides.push({ key: "extras", kicker: "UND SONST SO", big: "Noch mehr", label: "von dir in diesem Jahr", lines: extras, accent: "#f472b6", shareable: false });
  }

  slides.push({
    key: "outro", kicker: `MEIN JAHR ${r.year}`, big: "Danke!", label: "fürs Mitspielen, Mitfiebern und Dabeisein.",
    lines: ["Zeig deiner Community, wie dein Jahr war."], accent: "#2dd4bf", shareable: true,
  });
  return slides;
}
