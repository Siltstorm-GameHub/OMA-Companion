/**
 * Themensammlung: zeitlose Beiträge, die ohne Anlass und ohne Daten aus der App funktionieren. Fertige Texte, die im
 * Editor angepasst werden. Neue Themen einfach ergänzen; die `id` bleibt fest, sonst taucht Erledigtes wieder auf.
 * Client-sicher.
 */
import type { ContentSlide } from "./types";
import type { SeriesId } from "./series";

type Raw = Omit<ContentSlide, "key">;
export interface Theme { id: string; series: SeriesId; title: string; slides: Raw[]; caption?: string }

const A = "Papa von zwei", B = "Frühschicht", C = "Nur kurz da";
const chat = (id: string, title: string, titel: string, rows: [string, string, string][], tippt = ""): Theme =>
  ({ id: `chat-${id}`, series: "kennst", title, slides: [{ layout: "chat", f: { titel, tippt }, rows: rows.map(([name, zeit, text]) => ({ name, zeit, text })) }] });

const word = (id: string, begriff: string, eigentlich: string, bei_uns: string, satz: string): Theme => ({
  id: `wort-${id}`, series: "erklaert", title: begriff, slides: [
    { layout: "begriff", f: { begriff, satz: "Was es wirklich heißt" } },
    { layout: "bedeutung", f: { oben: "Im Wörterbuch", eigentlich, unten: "Bei uns", bei_uns, satz } }] });

const pc = (id: string, title: string, error: [string, string, string, string, string, string], question?: [string, string, string, string, string]): Theme => ({
  id: `pc-${id}`, series: "weisst", title, slides: [
    { layout: "fehler", f: { datei: error[0], titel: error[1], text: error[2], ja: error[3], nein: error[4], uhr: error[5] } },
    ...(question ? [{ layout: "frage", f: { fenster: question[0], titel: question[1], zeile1: question[2], zeile2: question[3], frage: question[4], eingabe: "Antwort hier eingeben", uhr: "23:59" } }] : [])] });

const vote = (id: string, a: string, symbolA: string, b: string, symbolB: string, caption?: string): Theme =>
  ({ id: `wahl-${id}`, series: "entscheide", title: `${a} oder ${b}`, slides: [{ layout: "wahl", f: { a, symbolA, b, symbolB } }], ...(caption ? { caption } : {}) });

const menu = (id: string, title: string, titel: string, rows: [string, string, string, string][]): Theme =>
  ({ id: `karte-${id}`, series: "reicht", title, slides: [{ layout: "karte", f: { titel }, rows: rows.map(([art, spiel, zeit, satz]) => ({ art, spiel, zeit, satz })) }] });

const pile = (id: string, title: string, frage: string, boxes: string[], beichte?: [string, string[]]): Theme => ({
  id: `stapel-${id}`, series: "stapel", title, slides: [
    { layout: "stapel", f: { frage }, rows: boxes.map(text => ({ text })) },
    ...(beichte ? [{ layout: "beichte", f: { titel: beichte[0] }, rows: beichte[1].map(text => ({ text })) }] : [])] });

export const THEMES: Theme[] = [
  // Kennst du das?
  chat("runde", "Nur eine Runde", "Feierabend-Runde", [[A, "20:02", "Nur eine Runde."], [B, "22:58", "Okay, eine noch."], [A, "00:14", "Letzte. Wirklich."], [B, "00:47", "Jetzt ist es auch egal."]]),
  chat("update", "Update statt Feierabend", "Feierabend", [[A, "20:00", "Bin da!"], [A, "20:01", "Update. 62 GB."], [B, "20:02", "Dann bis morgen."]]),
  chat("pause", "Kurz weg", "Runde 3", [[B, "21:10", "Bin kurz weg."], [A, "21:40", "Kurz?"], [B, "21:58", "Spülmaschine. Dann Wäsche. Dann Sofa."], [B, "21:59", "Das Sofa war der Fehler."]]),
  chat("termin", "Termin finden", "Wann zocken wir?", [[A, "Mo", "Dienstag?"], [B, "Mo", "Da ist Elternabend."], [C, "Di", "Freitag?"], [A, "Mi", "Da haben wir Besuch."], [B, "Do", "Also Mai."]]),
  chat("mikro", "Das Mikro", "Voice-Chat", [[A, "20:05", "Hört ihr mich?"], [B, "20:05", "Ja."], [A, "20:06", "Hört ihr mich jetzt?"], [B, "20:07", "Ja!"], [A, "20:12", "Komisch, keiner hört mich."]]),
  chat("frueher", "Früher und heute", "Damals und heute", [[A, "2004", "Es ist erst 3 Uhr!"], [A, "Heute", "Es ist schon halb zehn."]]),
  chat("kind", "Leise zocken", "Kind schläft", [[A, "20:31", "Kind schläft. Los geht’s."], [B, "20:32", "Mikro an?"], [A, "20:32", "Ich tippe heute."], [A, "20:40", "Kind ist wach."]]),
  chat("sale", "Schnäppchen", "Sommer-Sale", [[B, "18:00", "Diesmal kaufe ich nichts."], [B, "18:20", "Das war aber wirklich billig."], [B, "18:45", "Die anderen vier auch."]]),
  chat("brille", "Wo ist die Brille", "Turnierabend", [[A, "19:58", "Ich seh den Gegner nicht."], [B, "19:59", "Brille auf?"], [A, "20:03", "Ich seh den Gegner."]]),
  chat("ruecken", "Nach dem Marathon", "Tag danach", [[B, "09:00", "Vier Stunden gespielt gestern. Herrlich."], [A, "09:01", "Und der Rücken?"], [B, "09:15", "Ich diktiere diese Nachricht."]]),

  // OMA erklärt
  word("afk", "AFK", "Away from keyboard", "Der Trockner ist fertig.", "Völlig in Ordnung. Wir warten."),
  word("noob", "Noob", "Anfänger ohne Erfahrung", "Wir alle. Seit zwanzig Jahren.", "Können ist bei uns kein Aufnahmekriterium."),
  word("lag", "Lag", "Verzögerung in der Verbindung", "Der Grund für jede Niederlage.", "Auch bei Offline-Spielen."),
  word("gg", "GG", "Good game", "War schön mit euch.", "Sagen wir auch, wenn es keins war."),
  word("tank", "Tank", "Hält für die Gruppe Schaden aus", "Wer am Wochenende Kindergeburtstag hatte.", "Respekt an alle Tanks."),
  word("respawn", "Respawn", "Wiedereinstieg nach dem Ausscheiden", "Montag, 6:15 Uhr.", "Erst Kaffee, dann ansprechbar."),
  word("speedrun", "Speedrun", "Ein Spiel so schnell wie möglich beenden", "Einkaufen, bevor die Runde startet.", "Bestzeit: elf Minuten, Milch vergessen."),
  word("loot", "Loot", "Beute aus besiegten Gegnern", "Was die Kinder an Chips übrig lassen.", "Meistens Krümel."),
  word("grind", "Grind", "Ständiges Wiederholen für kleine Fortschritte", "Wäsche.", "Das Endgame kommt nie."),
  word("nerf", "Nerf", "Etwas wird schwächer gemacht", "Knie. Ab vierzig.", "Ein Patch ist nicht geplant."),
  word("campen", "Campen", "An einer Stelle auf Gegner lauern", "Sitzen bleiben. Ist bequem.", "Taktik nennen wir es nur, wenn es klappt."),
  word("crossplay", "Crossplay", "Zusammen spielen auf verschiedenen Geräten", "Einer am PC, einer im Bügelzimmer.", "Hauptsache, alle sind dabei."),

  // Weißt du noch?
  pc("monitor", "Der Monitor auf der Treppe", ["LAN_2003.bmp", "Monitor wiegt 20 Kilo.", "Trotzdem in den dritten Stock tragen?", "Ja", "Jammern", "18:30"], ["Netzwerk", "Mitspieler werden gesucht …", "Verbleibende Zeit: 2 Stunden", "Fehlend: ein Kabel, 3 Meter", "Was war dein erstes LAN-Spiel?"]),
  pc("telefon", "Mama telefoniert", ["Modem.bmp", "Verbindung getrennt.", "Jemand hat den Hörer abgenommen. Schreien?", "Ja", "Laut ja", "17:45"], ["Einwahl", "Verbindung wird hergestellt …", "Geräusch: unvergesslich", "Kosten: fragt lieber nicht", "Wer hat bei euch immer telefoniert?"]),
  pc("cd", "CD 3 von 4", ["Installation.bmp", "Bitte CD 3 einlegen.", "CD 3 liegt bei einem Freund. Trotzdem weiter?", "Hoffen", "Hinfahren", "15:20"], ["Installation", "Dateien werden kopiert …", "Fertig: 99 Prozent", "Seit: gestern", "Welches Spiel hatte die meisten CDs?"]),
  pc("memory", "Speicherkarte voll", ["Spielstand.bmp", "Speicherkarte voll.", "Welchen Spielstand vom Bruder löschen?", "Alle", "Den besten", "14:05"], ["Speicherkarte", "Freier Platz wird gesucht …", "Gefunden: keiner", "Beste Ausrede: war schon so", "Welchen Spielstand hast du verloren?"]),
  pc("anleitung", "Die Anleitung im Auto lesen", ["Heimfahrt.bmp", "Spiel gekauft. Noch 40 Minuten Fahrt.", "Anleitung auf der Rückbank lesen?", "Ja", "Zweimal", "16:30"]),
  pc("demo", "Die Demo-CD", ["Demo-CD.bmp", "Die Demo ist zu Ende.", "Level 1 zum hundertsten Mal spielen?", "Ja", "Natürlich", "15:00"], ["Heft-CD", "Inhalt wird gelesen …", "Demos: 12", "Durchgespielt: alle, oft", "Welche Demo hast du geliebt?"]),
  pc("splitscreen", "Nicht auf meinen Bildschirm gucken", ["Splitscreen.bmp", "Du schaust auf meine Bildschirmhälfte!", "Schummelei zugeben?", "Nein", "Niemals", "19:10"]),

  // Entscheide dich
  vote("couch", "Couch-Koop", "pad", "Online", "netz"),
  vote("zeit", "Früh aufstehen", "sonne", "Spät zocken", "mond"),
  vote("getraenk", "Kaffee", "tasse", "Energy", "schwert", "Beim Zocken, versteht sich."),
  vote("klasse", "Schwert", "schwert", "Heiltrank", "herz", "Bist du Angriff oder hältst du den Laden am Leben?"),
  vote("ziel", "Gewinnen", "pokal", "Lachen", "herz", "Bei uns ist die Antwort klar."),
  vote("steuer", "Controller", "pad", "Maus und Tasten", "netz"),
  vote("schwer", "Leicht", "sonne", "Schwer", "schwert", "Leicht zählt auch. Zwinkern verboten."),

  // Reicht für heute
  menu("feierabend", "Karte für den Feierabend", "Tageskarte", [["Kleine Portion", "Rocket League", "20 Min.", "Drei Runden, frisch vom Feld"], ["Hauptgericht", "Deep Rock Galactic", "2 Std.", "Zwerge, dazu Bier und Käfer"], ["Für den ganzen Tisch", "Golf With Your Friends", "1 Std.", "Schmeckt auch ohne Talent"]]),
  menu("zweit", "Karte für zwei", "Für zwei", [["Zum Teilen", "It Takes Two", "2 Std.", "Streit und Versöhnung inklusive"], ["Mit Köpfchen", "Portal 2", "1 Std.", "Koop-Kammern, scharf gedacht"], ["Bodenständig", "Stardew Valley", "Open End", "Rüben, frisch geerntet"]]),
  menu("kueche", "Karte aus der Chaosküche", "Aus der Küche", [["Heiß und hektisch", "Overcooked! 2", "30 Min.", "Schreien gehört zum Rezept"], ["Eigenes Lokal", "PlateUp!", "1 Std.", "Gäste warten nicht gern"], ["Nachtisch", "Moving Out", "45 Min.", "Sofa durchs Fenster"]]),
  menu("quatsch", "Karte zum Lachen", "Quatschkarte", [["Wackelig", "Human Fall Flat", "1 Std.", "Körperspannung ist aus"], ["Schienenersatz", "Unrailed!", "30 Min.", "Der Zug wartet nicht"], ["Mit Knall", "Keep Talking", "20 Min.", "Bitte genau beschreiben"]]),
  menu("allein", "Karte für einen allein", "Ruhige Küche", [["Fünf-Minuten-Terrine", "Balatro", "30 Min.", "Nur eine Runde, sagt jeder"], ["Hausmannskost", "PowerWash Simulator", "1 Std.", "Dreck weg, Kopf frei"], ["Langsam gegart", "Dorfromantik", "45 Min.", "Plättchen für Plättchen"]]),

  // Stapel der Schande
  pile("unten", "Ganz unten im Stapel", "Welches Spiel liegt bei dir ganz unten?", ["Rollenspiel, 120 Std.", "Im Sale für 4,99 €", "„Das wird mein Winterspiel“", "Geschenk von 2019", "Alle schwärmen davon", "Bis zum Tutorial gekommen"], ["Meine Beichte", ["Gekauft: Sommer-Sale", "Gespielt: 14 Minuten", "Ausrede: keine Zeit", "Neuer Plan: zu viert"]]),
  pile("doppelt", "Doppelt gekauft", "Welches Spiel hast du mehr als einmal gekauft?", ["Für die Konsole", "Für den PC", "Für unterwegs", "Als Sonderausgabe", "Weil es im Angebot war"]),
  pile("abgebrochen", "Kurz vorm Ende", "Bei welchem Spiel fehlte nur noch der Endgegner?", ["Morgen mache ich weiter", "Das war 2017", "Steuerung vergessen", "Geschichte auch vergessen"], ["Kurz vor Schluss", ["Fortschritt: 97 Prozent", "Pause: eine Woche", "Daraus wurden: Jahre", "Neu anfangen"]]),
  pile("hoehe", "Wie hoch ist dein Stapel", "Wie viele ungespielte Spiele hast du?", ["Unter zehn: angeblich", "Bis fünfzig: normal", "Bis hundert: Sammler", "Darüber: einer von uns"]),
  pile("empfohlen", "Du musst das spielen", "Welches Spiel empfehlen dir alle seit Jahren?", ["„Das Beste überhaupt“", "„Ab Stunde 30 wird es gut“", "„Immer noch nicht gespielt?“", "„Ich leih es dir“"]),

  // Den Klein gemacht (Bild kommt von euch)
  { id: "klein-tor", series: "klein", title: "Leeres Tor", slides: [
    { layout: "moment", f: { knall: "Knapp daneben", kasten: "Leeres Tor.", satz: "Und dann kam der Pfosten." } },
    { layout: "erklaerung", f: { titel: "Den Klein machen", text: "Verpennen, kurz weg sein oder knapp verfehlen.\n\nPassiert uns allen. Bei uns hat es einen Namen." } }] },
  { id: "klein-wand", series: "klein", title: "Gegen die Wand", slides: [{ layout: "moment", f: { knall: "Volltreffer", kasten: "Die Wand.", satz: "Der Gegner stand daneben." } }] },
  { id: "klein-aim", series: "klein", title: "Kartoffel-Aim", slides: [
    { layout: "moment", f: { knall: "Daneben", kasten: "Schuss 14.", satz: "Der Gegner lebt. Der Baum nicht." } },
    { layout: "erklaerung", f: { titel: "Kartoffel-Aim", text: "Zielen wie mit einer Kartoffel in der Hand.\n\nWir trainieren das nicht weg. Wir pflegen es." } }] },

  // Komm dazu
  { id: "komm-zuschauen", series: "komm", title: "Zuschauen reicht auch", slides: [
    { layout: "karte", f: { titel: "Du musst nichts können", termin: "Jeden Abend, wenn du magst", text: "Mitspielen, zuschauen oder nur mitreden.\nFamilie und Schlaf gehen vor." } },
    { layout: "schritte", f: {}, rows: [{ titel: "Discord beitreten", text: "Hallo sagen reicht" }, { titel: "Umschauen", text: "Mikro ist kein Muss" }, { titel: "Mitmachen", text: "Oder erst mal nur zuhören" }] }] },
  { id: "komm-fuerwen", series: "komm", title: "Für wen wir da sind", slides: [
    { layout: "karte", f: { titel: "Zocken ohne Druck", termin: "Für Erwachsene mit Alltag", text: "Job, Kinder, Rücken: kennen wir.\nGespielt wird, wenn es passt." } }] },
];
