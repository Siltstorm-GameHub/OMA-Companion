/**
 * Begleittexte und Hashtags, die sich innerhalb einer Serie abwechseln, damit das Profil nicht nach Vorlage aussieht.
 * Der erste Eintrag ist der Standard der Serie. Neue Fassungen hinten anhängen: Die Reihenfolge bestimmt, welches Thema
 * welchen Text bekommt, und geänderte Texte brauchen im Vorrat eine neue Freigabe. Client-sicher.
 */
import type { SeriesId } from "./series";

const VARIANTS: Partial<Record<SeriesId, { captions: string[]; hashtags: string[] }>> = {
  kennst: {
    captions: [
      "Wem schickst du das?", "Sag uns, dass wir nicht die Einzigen sind.", "Wer aus deiner Runde ist das?", "Frei erfunden. Fast.", "Und, bist du eher links oder rechts im Chat?",
      "Jede Gruppe hat so jemanden. Wer ist es bei euch?", "Wir haben nachgezählt: Das passiert jede Woche.",
    ],
    hashtags: ["#gaming #gamerlife #zocken #feierabend", "#gaminghumor #zocken #gamer #alltag", "#gamerlife #zockenmitfreunden #gaminghumor", "#zocken #feierabend #ü30gamer"],
  },
  erklaert: {
    captions: [
      "Welchen Begriff sollen wir als Nächstes erklären?", "Wieder was gelernt. Oder auch nicht.", "Bitte nicht im Bewerbungsgespräch verwenden.", "Wie würdest du es erklären?",
      "Aus dem großen Wörterbuch für müde Spieler.", "Schick das jemandem, der immer nachfragt.",
    ],
    hashtags: ["#gaming #gamerlife #zocken #gaminghumor", "#gamingwissen #zocken #gaminghumor", "#gamer #gamersprache #zocken", "#gaminghumor #ü30gamer #zocken"],
  },
  haus: {
    captions: [
      "Welche Regel fehlt noch?", "Gilt bei uns ab sofort. Eigentlich schon immer.", "Hängt bei uns neben der Tür. Also, würde sie.", "Würdest du unterschreiben?", "Zocken ohne Druck. Hier steht, wie das geht.",
    ],
    hashtags: ["#gaming #community #zocken #gamerlife", "#zockenohnedruck #gamingcommunity #zocken", "#gamingcommunity #ü30gamer #feierabend"],
  },
  reicht: {
    captions: [
      "Was kommt bei dir heute auf den Tisch?", "Speichern für den Abend, an dem euch nichts einfällt.", "Was fehlt auf der Karte?", "Schick das der Person, die sonst wieder eine Stunde lang aussucht.", "Welches davon kennst du schon?",
    ],
    hashtags: ["#koop #coopgames #gamingtipps #zocken", "#spieletipp #gamingtipps #feierabend", "#coopgames #zockenmitfreunden #spieletipps"],
  },
  weisst: {
    captions: [
      "Was ist deine Erinnerung daran?", "Erzähl den Jüngeren davon. Sie glauben es nicht.", "Damals ganz normal.", "Wer das noch kennt, hat heute Rücken.", "Schick das jemandem, der damals dabei war.", "Früher war nicht alles besser. Aber das hier schon ein bisschen.",
    ],
    hashtags: ["#retrogaming #lanparty #nostalgie #gaming", "#90er #retrogaming #kindheit", "#nostalgie #2000er #zocken", "#retro #kindheitserinnerungen #gaming"],
  },
  stapel: {
    captions: [
      "Beichte in den Kommentaren. Wir urteilen nicht. Also kaum.", "Du bist nicht allein. Dein Stapel auch nicht.", "Nächstes Wochenende bestimmt.", "Wie hoch ist dein Stapel?", "Der Ehrlichste gewinnt nichts, aber unseren Respekt.",
    ],
    hashtags: ["#pileofshame #gaming #backlog #zocken", "#backlog #gaminghumor #zocken", "#pileofshame #gamerlife #steam"],
  },
  entscheide: {
    captions: [
      "Es gibt nur eine richtige Antwort. Welche?", "Schreib es in die Kommentare und steh dazu.", "Frag deine Runde. Wir haften nicht für die Folgen.", "Beides gilt nicht.", "Oben oder unten?",
    ],
    hashtags: ["#gaming #umfrage #zocken", "#entscheidedich #gaming #zocken", "#gamingcommunity #zocken #gamer"],
  },
  gratis: {
    captions: ["Mitnehmen, solange es geht. Spielen kannst du es auch noch in fünf Jahren.", "Kostet nichts, außer Platz auf dem Stapel.", "Schick das jemandem, der es sonst verpasst."],
    hashtags: ["#gratisspiele #freegames #gaming #zocken", "#gratis #freegames #spieletipp"],
  },
};

/** Text und Hashtags für das n-te Thema einer Serie; ohne Fassungen gilt der Standard der Serie. */
export function variant(series: SeriesId, n: number, fallback: { caption: string; hashtags: string }): { caption: string; hashtags: string } {
  const v = VARIANTS[series];
  return v ? { caption: v.captions[n % v.captions.length], hashtags: v.hashtags[n % v.hashtags.length] } : { caption: fallback.caption, hashtags: fallback.hashtags };
}
