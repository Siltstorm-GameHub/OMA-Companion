/**
 * Die Serien der Social-Media-Redaktion: Zweck, Folienaufbau mit Feldern und Startfassung.
 * Gezeichnet werden sie in components/content/SeriesCanvas.tsx, der Editor baut seine Felder aus dieser Liste.
 * Neue Felder brauchen keinen weiteren Eingriff, neue Aufbauten eine Zeichnung. Client-sicher.
 */
import type { ContentSlide } from "./types";

export interface Field { key: string; label: string; max: number; multiline?: boolean; options?: { value: string; label: string }[] }
export interface Layout {
  id: string;
  name: string;
  fields: Field[];
  rows?: { label: string; min: number; max: number; fields: Field[]; image?: boolean };
  /** Beschriftung des Bildfelds; fehlt = kein Bild */
  image?: string;
}
export type SeriesId = "kennst" | "weisst" | "klein" | "entscheide" | "reicht" | "erklaert" | "stapel" | "sowars" | "gratis" | "komm" | "haus";
export interface SeriesDef {
  id: SeriesId;
  name: string;
  style: string;
  about: string;
  /** Übliches Format, im Editor zuerst gezeigt */
  format: "post" | "portrait";
  /** Eigene Geschichten der Community (nicht für Leute gemacht, die uns noch nicht kennen) */
  own?: boolean;
  hashtags: string;
  caption: string;
  layouts: Layout[];
  /** Startfassung ohne Schlussbild */
  start: Omit<ContentSlide, "key">[];
}

const t = (key: string, label: string, max: number, multiline = false): Field => ({ key, label, max, ...(multiline ? { multiline } : {}) });

export const OUTRO: Layout = { id: "schluss", name: "Schlussbild", fields: [t("satz", "Satz", 50)] };
export const OUTRO_START: Omit<ContentSlide, "key"> = { layout: "schluss", f: { satz: "Zocken ohne Druck." } };

export const SYMBOLS = [
  { value: "pad", label: "Controller" }, { value: "netz", label: "Funkwellen" }, { value: "herz", label: "Herz" }, { value: "mond", label: "Mond" },
  { value: "sonne", label: "Sonne" }, { value: "schwert", label: "Schwert" }, { value: "tasse", label: "Tasse" }, { value: "pokal", label: "Pokal" },
];

/** Zeichnungen in components/content/RetroScenes.tsx */
export const SCENES = [
  { value: "lan", label: "LAN-Party" }, { value: "diskette", label: "Disketten" }, { value: "zettel", label: "Notizzettel" }, { value: "modul", label: "Konsole mit Modul" }, { value: "fernseher", label: "Kleiner Fernseher" },
  { value: "telefon", label: "Telefon und Modem" }, { value: "cd", label: "CD und Hülle" }, { value: "auto", label: "Heimfahrt im Auto" }, { value: "rechner", label: "Rechner mit Chat" }, { value: "heft", label: "Zeitschrift" },
  { value: "regal", label: "Regal in der Videothek" }, { value: "sommer", label: "Sommerferien" },
];

const SERIES_BASE: SeriesDef[] = [
  {
    id: "kennst", name: "Kennst du das?", style: "Gruppenchat", format: "portrait",
    about: "Der Alltag beim Zocken als Chat. Für Leute, die euch noch nicht kennen, zum Weiterschicken an Freunde.",
    hashtags: "#gaming #gamerlife #zocken #feierabend", caption: "Wem schickst du das?",
    layouts: [{
      id: "chat", name: "Chat", fields: [t("titel", "Name des Chats oder Tag", 30), t("tippt", "Wer gerade schreibt (leer = niemand)", 24)],
      rows: { label: "Nachricht", min: 1, max: 5, fields: [t("name", "Name", 24), t("text", "Text", 90, true), t("zeit", "Uhrzeit", 5)] },
    }],
    start: [{ layout: "chat", f: { titel: "Feierabend-Runde", tippt: "" }, rows: [
      { name: "Papa von zwei", text: "Nur eine Runde.", zeit: "20:02" }, { name: "Frühschicht", text: "Okay, eine noch.", zeit: "22:58" },
      { name: "Papa von zwei", text: "Letzte. Wirklich.", zeit: "00:14" }, { name: "Frühschicht", text: "Jetzt ist es auch egal.", zeit: "00:47" },
    ] }],
  },
  {
    id: "weisst", name: "Weißt du noch?", style: "Alter Rechner", format: "portrait",
    about: "Erinnerungen von LAN-Party bis Ladebildschirm, mit eigenen alten Fotos oder gezeichnet.",
    hashtags: "#retrogaming #lanparty #nostalgie #gaming", caption: "Was ist deine Erinnerung daran?",
    layouts: [
      { id: "fehler", name: "Bild mit Fehlermeldung", image: "Altes Foto (sonst die Zeichnung)", fields: [
        { key: "motiv", label: "Zeichnung", max: 12, options: SCENES },
        t("datei", "Dateiname des Bildes", 24), t("titel", "Meldung", 40), t("text", "Rückfrage", 80, true), t("ja", "Linker Knopf", 14), t("nein", "Rechter Knopf", 14), t("uhr", "Uhrzeit", 5)] },
      { id: "frage", name: "Ladebalken und Frage", fields: [
        t("fenster", "Fenstertitel oben", 24), t("titel", "Ladetext", 40), t("zeile1", "Zeile 1", 40), t("zeile2", "Zeile 2", 40), t("frage", "Frage", 60, true), t("eingabe", "Text im Eingabefeld", 30), t("uhr", "Uhrzeit", 5)] },
    ],
    start: [
      { layout: "fehler", f: { motiv: "lan", datei: "LAN_2003.bmp", titel: "Monitor wiegt 20 Kilo.", text: "Trotzdem in den dritten Stock tragen?", ja: "Ja", nein: "Jammern", uhr: "18:30" } },
      { layout: "frage", f: { fenster: "Netzwerk", titel: "Mitspieler werden gesucht …", zeile1: "Verbleibende Zeit: 2 Stunden", zeile2: "Fehlend: ein Kabel, 3 Meter", frage: "Was war dein erstes LAN-Spiel?", eingabe: "Antwort hier eingeben", uhr: "03:00" } },
    ],
  },
  {
    id: "klein", name: "Den Klein gemacht", style: "Comic", format: "portrait", own: true,
    about: "Ein Moment, der knapp danebenging, mit eurem Running Gag. Nur mit Okay der gezeigten Person.",
    hashtags: "#gamingfails #gaming #zocken", caption: "Bei uns heißt das: den Klein machen.",
    layouts: [
      { id: "moment", name: "Moment", image: "Standbild oder Screenshot", fields: [t("knall", "Text im Stern", 24), t("kasten", "Text im Kasten", 24), t("satz", "Satz darunter", 50)] },
      { id: "erklaerung", name: "Erklärung", fields: [t("titel", "Überschrift", 36), t("text", "Text", 170, true)] },
    ],
    start: [
      { layout: "moment", f: { knall: "Knapp daneben", kasten: "Leeres Tor.", satz: "Und dann kam der Pfosten." } },
      { layout: "erklaerung", f: { titel: "Den Klein machen", text: "Verpennen, kurz weg sein oder knapp verfehlen.\n\nPassiert uns allen. Bei uns hat es einen Namen." } },
    ],
  },
  {
    id: "entscheide", name: "Entscheide dich", style: "Arcade", format: "portrait",
    about: "Zwei Möglichkeiten zum Abstimmen in der Story. Den Umfrage-Sticker setzt du beim Posten, am nächsten Tag kommt das Ergebnis.",
    hashtags: "#gaming #umfrage #zocken", caption: "Es gibt nur eine richtige Antwort. Welche?",
    layouts: [
      { id: "wahl", name: "Abstimmung", fields: [t("a", "Oben", 22), { ...t("symbolA", "Symbol oben", 10), options: SYMBOLS }, t("b", "Unten", 22), { ...t("symbolB", "Symbol unten", 10), options: SYMBOLS }] },
      { id: "ergebnis", name: "Ergebnis", fields: [t("titel", "Überschrift", 30), t("a", "Erste Antwort", 22), t("prozent", "Prozent für die erste Antwort", 3), t("b", "Zweite Antwort", 22), t("satz", "Satz darunter", 60)] },
    ],
    start: [{ layout: "wahl", f: { a: "Couch-Koop", symbolA: "pad", b: "Online", symbolB: "netz" } }],
  },
  {
    id: "reicht", name: "Reicht für heute", style: "Tageskarte", format: "post",
    about: "Spieltipps nach verfügbarer Zeit. Nützlich, darum wird es gern gespeichert.",
    hashtags: "#koop #coopgames #gamingtipps #zocken", caption: "Was kommt bei dir heute auf den Tisch?",
    layouts: [
      { id: "karte", name: "Tageskarte", fields: [t("titel", "Überschrift", 18)],
        rows: { label: "Gericht", min: 1, max: 3, fields: [t("art", "Gang", 26), t("spiel", "Spiel", 28), t("zeit", "Zeit", 10), t("satz", "Beschreibung", 44)] } },
      { id: "gericht", name: "Einzelnes Spiel", image: "Spielbild", fields: [t("art", "Gang", 26), t("spiel", "Spiel", 28), t("hinweis", "Hinweis unten", 60)],
        rows: { label: "Angabe", min: 1, max: 3, fields: [t("name", "Bezeichnung", 18), t("wert", "Angabe", 24)] } },
    ],
    start: [{ layout: "karte", f: { titel: "Tageskarte" }, rows: [
      { art: "Kleine Portion", spiel: "Rocket League", zeit: "20 Min.", satz: "Drei Runden, frisch vom Feld" },
      { art: "Hauptgericht", spiel: "Deep Rock Galactic", zeit: "2 Std.", satz: "Zwerge, dazu Bier und Käfer" },
      { art: "Für den ganzen Tisch", spiel: "Golf With Your Friends", zeit: "1 Std.", satz: "Schmeckt auch ohne Talent" },
    ] }],
  },
  {
    id: "erklaert", name: "OMA erklärt", style: "Plakat", format: "post",
    about: "Gaming-Begriffe trocken übersetzt. Braucht nur Text und geht damit immer.",
    hashtags: "#gaming #gamerlife #zocken #gaminghumor", caption: "Welchen Begriff sollen wir als Nächstes erklären?",
    layouts: [
      { id: "begriff", name: "Begriff", fields: [t("begriff", "Begriff", 16), t("satz", "Zeile darunter", 40)] },
      { id: "bedeutung", name: "Bedeutung", fields: [t("oben", "Kleine Zeile oben", 30), t("eigentlich", "Eigentliche Bedeutung", 60), t("unten", "Kleine Zeile Mitte", 30), t("bei_uns", "Bedeutung bei uns", 60), t("satz", "Satz darunter", 80)] },
    ],
    start: [
      { layout: "begriff", f: { begriff: "AFK", satz: "Was es wirklich heißt" } },
      { layout: "bedeutung", f: { oben: "Im Wörterbuch", eigentlich: "Away from keyboard", unten: "Bei uns", bei_uns: "Der Trockner ist fertig.", satz: "Völlig in Ordnung. Wir warten." } },
    ],
  },
  {
    id: "stapel", name: "Stapel der Schande", style: "Fotoalbum", format: "post",
    about: "Ungespielte Spiele beichten. Lädt zum Kommentieren ein.",
    hashtags: "#pileofshame #gaming #backlog #zocken", caption: "Beichte in den Kommentaren. Wir urteilen nicht. Also kaum.",
    layouts: [
      { id: "stapel", name: "Stapel", fields: [t("frage", "Frage", 60)], rows: { label: "Hülle", min: 3, max: 6, fields: [t("text", "Aufschrift", 28)] } },
      { id: "beichte", name: "Beichtzettel", fields: [t("titel", "Überschrift", 24)], rows: { label: "Zeile (die letzte bleibt offen)", min: 2, max: 4, fields: [t("text", "Text", 34)] } },
    ],
    start: [
      { layout: "stapel", f: { frage: "Welches Spiel liegt bei dir ganz unten?" }, rows: ["Rollenspiel, 120 Std.", "Im Sale für 4,99 €", "„Das wird mein Winterspiel“", "Geschenk von 2019", "Alle schwärmen davon", "Bis zum Tutorial gekommen"].map(text => ({ text })) },
      { layout: "beichte", f: { titel: "Meine Beichte" }, rows: ["Gekauft: Sommer-Sale", "Gespielt: 14 Minuten", "Ausrede: keine Zeit", "Neuer Plan: zu viert"].map(text => ({ text })) },
    ],
  },
  {
    id: "sowars", name: "So war’s", style: "Sammelkarte", format: "post", own: true,
    about: "Rückblick auf Turnier oder Eventabend, gern mit Zahlen, die nicht ganz ernst sind.",
    hashtags: "#gaming #community #oldmastersallies", caption: "Danke an alle, die dabei waren.",
    layouts: [
      { id: "event", name: "Event", image: "Bild vom Abend", fields: [t("titel", "Titel", 30), t("satz", "Zeile darunter", 60)] },
      { id: "zahlen", name: "Zahlen", fields: [], rows: { label: "Zahl", min: 2, max: 4, fields: [t("wert", "Zahl", 6), t("text", "Beschriftung", 28)] } },
      { id: "foto", name: "Bild mit Unterschrift", image: "Bild", fields: [t("satz", "Unterschrift", 60)] },
    ],
    start: [
      { layout: "event", f: { titel: "Name des Abends", satz: "Wer, was, wie viel" } },
      { layout: "zahlen", f: {}, rows: [{ wert: "12", text: "Leute" }, { wert: "3", text: "Stunden" }, { wert: "1", text: "Hund im Voice-Chat" }, { wert: "0", text: "Leute mit Druck" }] },
    ],
  },
  {
    id: "gratis", name: "Gerade gratis", style: "Plakat", format: "post",
    about: "Kostenlose Spiele der Woche. Titel, Bild und Frist füllt die App vor.",
    hashtags: "#gratisspiele #freegames #gaming #zocken", caption: "Mitnehmen, solange es geht. Spielen kannst du es auch noch in fünf Jahren.",
    layouts: [
      { id: "aufmacher", name: "Aufmacher", fields: [t("gross", "Große Zeile", 5), t("satz", "Text darunter", 50, true)] },
      { id: "spiele", name: "Spiele", fields: [], rows: { label: "Spiel", min: 1, max: 2, image: true, fields: [t("titel", "Titel", 40), t("wo", "Shop und Frist", 50), t("fuer", "Für wen", 50)] } },
    ],
    start: [
      { layout: "aufmacher", f: { gross: "0 €", satz: "Ein Spiel,\nbis Donnerstag" } },
      { layout: "spiele", f: {}, rows: [{ titel: "Titel des Spiels", wo: "Shop · bis wann", fuer: "Für: einen ruhigen Abend allein" }] },
    ],
  },
  {
    id: "komm", name: "Komm dazu", style: "Eintrittskarte", format: "post", own: true,
    about: "Einladung zum nächsten Event, mit den Schritten für Neue.",
    hashtags: "#gaming #mitspielergesucht #community #zocken", caption: "Alle Infos über den Link in der Bio.",
    layouts: [
      { id: "karte", name: "Eintrittskarte", image: "Eventbild", fields: [t("titel", "Titel", 40), t("termin", "Termin", 30), t("text", "Text", 100, true)] },
      { id: "schritte", name: "Schritte", fields: [], rows: { label: "Schritt", min: 1, max: 3, fields: [t("titel", "Schritt", 28), t("text", "Erklärung", 50)] } },
    ],
    start: [
      { layout: "karte", f: { titel: "Name des Events", termin: "Freitag, 20 Uhr", text: "Eintritt frei. Können nicht nötig.\nAufhören, wann du willst." } },
      { layout: "schritte", f: {}, rows: [{ titel: "Discord beitreten", text: "Hallo sagen reicht" }, { titel: "Abends reinkommen", text: "Mikro ist kein Muss" }, { titel: "Mitspielen", text: "Zuschauen geht auch" }] },
    ],
  },
  {
    id: "haus", name: "Hausordnung", style: "Schild", format: "post",
    about: "Eine Regel pro Beitrag. Zeigt Fremden, wie es bei euch zugeht, ganz ohne Event.",
    hashtags: "#gaming #community #zocken #gamerlife", caption: "Welche Regel fehlt noch?",
    layouts: [{ id: "regel", name: "Regel", fields: [t("nummer", "Nummer", 3), t("regel", "Regel", 70, true), t("zusatz", "Zusatz in klein", 80)] }],
    start: [{ layout: "regel", f: { nummer: "1", regel: "Familie geht vor.", zusatz: "Auch mitten in der Runde." } }],
  },
];

/** Jede Serie hat zusätzlich das gemeinsame Schlussbild */
export const SERIES: SeriesDef[] = SERIES_BASE.map(s => ({ ...s, layouts: [...s.layouts, OUTRO] }));

/** Folien mit Schlüsseln versehen; Karussells enden mit dem Schlussbild. */
export function withKeys(slides: Omit<ContentSlide, "key">[], outro = slides.length > 1): ContentSlide[] {
  // Das Schlussbild übernimmt Stilrichtung und Farbe
  const { look, tone } = slides[0] ?? {};
  return [...slides, ...(outro ? [{ ...OUTRO_START, ...(look ? { look, tone } : {}) }] : [])].map((s, i) => ({ ...s, key: `f${i + 1}` }));
}
