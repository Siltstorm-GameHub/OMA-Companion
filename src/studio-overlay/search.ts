import type { OverlayScene } from "@/components/overlay/types";

/** Ziel einer Suche: Bereich, dazu Szene, Ansicht, Element oder aufgeklappter Abschnitt. */
export type Area = "look" | "szenen" | "alerts" | "community" | "automatik";
export type Target = { area: Area; scene?: OverlayScene; view?: "profile" | "event"; select?: string; fold?: string };
type Entry = { label: string; where: string; words: string; to: Target };

const e = (label: string, where: string, words: string, to: Target): Entry => ({ label, where, words, to });
const game = (label: string, select: string, words = "", view: "profile" | "event" = "profile") => e(label, view === "event" ? "Spiel · Turnier" : "Spiel", words, { area: "szenen", scene: "gameplay", view, select });
const ENTRIES: Entry[] = [
  e("Stil", "Look", "design vorlage theme aussehen", { area: "look", fold: "stil" }),
  e("Fertige Looks", "Look", "paket übergang", { area: "look" }),
  e("Hintergrund", "Look", "bild motiv pause intro", { area: "look", fold: "hintergrund" }),
  e("Farben", "Look", "hauptfarbe zweitfarbe akzent", { area: "look", fold: "farben" }),
  e("Schrift", "Look", "font text", { area: "look", fold: "farben" }),
  e("Ecken und Deckkraft", "Look", "rund eckig durchsichtig transparenz", { area: "look", fold: "farben" }),
  e("Stil des Kamera-Rahmens", "Look", "webcam leuchten", { area: "look", fold: "rahmen" }),
  game("Kamera-Rahmen", "camera", "webcam facecam folgen breite format greenscreen"),
  game("Social-Leiste", "socials", "instagram youtube tiktok discord kanäle links"),
  game("Logo & Kanal", "brand", "marke profil name banner namensschild zweite zeile oma"),
  game("Gemeinsam live mit …", "brand", "gemeinsam streamen zusammen mitstreamer partner hinweis"),
  game("Mein Turnierstand", "brand", "platz nächstes match logo"),
  game("Rang", "rank", "punkte"),
  game("Nächstes Event", "nextEvent", "termin kalender"),
  game("Clips im Spiel", "community", "umfrage wanderpokal"),
  game("Gerade live", "liveMembers", "raid tipps"),
  game("Letzter Follower", "lastFollower", "twitch"),
  game("Letzter Sub", "lastSub", "twitch abo"),
  game("Follower-Ziel", "followGoal", "twitch ziel goal"),
  game("Live / Event / Spiel", "liveinfo", "turnier info", "event"),
  game("Aktuelles Match", "ticker", "ticker gegner", "event"),
  game("Turnierbaum", "bracket", "ko bracket", "event"),
  game("Tabelle", "table", "liga stand", "event"),
  game("Reihentabelle", "seriesTable", "serie gesamt", "event"),
  game("Teilnehmer", "participants", "spieler", "event"),
  e("Text in der Pause", "Pause", "titel gleich geht es weiter", { area: "szenen", scene: "pause", select: "pausetitle" }),
  e("Widgets der Pause", "Pause", "plätze turnier events tabelle", { area: "szenen", scene: "pause" }),
  e("Clips in der Pause", "Pause", "community", { area: "szenen", scene: "pause", select: "clips" }),
  e("Aufbau der Kamera-Szene", "Kamera", "just chatting reden groß", { area: "szenen", scene: "camera" }),
  e("Chat neben der Kamera", "Kamera", "multichat nachrichten", { area: "szenen", scene: "camera" }),
  e("Freigestellte Kamera", "Kamera", "greenscreen hintergrund entfernt frei stehend", { area: "szenen", scene: "camera", select: "camera" }),
  e("Text im Intro", "Intro", "titel start countdown", { area: "szenen", scene: "intro", select: "title" }),
  e("Text im Outro", "Outro", "titel ende danke", { area: "szenen", scene: "outro", select: "title" }),
  e("Welche Clips laufen", "Clips", "quelle beliebteste neueste ton ab 18", { area: "szenen", scene: "clips", select: "player" }),
  e("Raid-Tipps", "Outro", "live weiterleiten", { area: "szenen", scene: "outro", select: "raid" }),
  e("Alerts an oder aus", "Alerts", "follower sub bits raid meldung", { area: "alerts" }),
  e("Position und Dauer der Alerts", "Alerts", "oben unten sekunden", { area: "alerts" }),
  e("Lautstärke der Alerts", "Alerts", "laut leise sound ton", { area: "alerts" }),
  e("Ton der Alerts", "Alerts", "sound klang", { area: "alerts", fold: "alertlook" }),
  e("Aussehen der Alerts", "Alerts", "look farbe", { area: "alerts", fold: "alertlook" }),
  e("Texte der Alerts", "Alerts", "follow sub geschenk bits raid mindestens", { area: "alerts", fold: "alerttexte" }),
  e("Profilbild, Nachricht, ALLY", "Alerts", "avatar jubelt", { area: "alerts", fold: "alertmehr" }),
  e("Meine Clips freigeben", "Community", "eigene sperren", { area: "community" }),
  e("Eigener Stil je Spiel oder Reihe", "Automatik", "regel wechseln", { area: "automatik" }),
  e("Look bei Events", "Automatik", "event original", { area: "automatik", fold: "eventlook" }),
  e("Leicht-Modus", "Automatik", "leistung ruckelt performance", { area: "automatik", fold: "leistung" }),
  e("Übergänge und Einflug", "Automatik", "animation blende leistung", { area: "automatik", fold: "leistung" }),
];

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/ß/g, "ss");
/** Treffer, zuerst die, deren Name passt. Mehrere Wörter müssen alle vorkommen. */
export function search(query: string): Entry[] {
  const words = norm(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const score = (x: Entry) => {
    const name = norm(x.label), all = `${name} ${norm(x.where)} ${norm(x.words)}`;
    return words.every(w => all.includes(w)) ? (name.startsWith(words[0]) ? 0 : words.every(w => name.includes(w)) ? 1 : 2) : -1;
  };
  return ENTRIES.map(x => [score(x), x] as const).filter(([s]) => s >= 0).sort((a, b) => a[0] - b[0]).map(([, x]) => x).slice(0, 10);
}
export const allTargets = () => ENTRIES.map(x => x.to);
