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

const pc = (id: string, motiv: string, title: string, error: [string, string, string, string, string, string], question?: [string, string, string, string, string]): Theme => ({
  id: `pc-${id}`, series: "weisst", title, slides: [
    { layout: "fehler", f: { motiv, datei: error[0], titel: error[1], text: error[2], ja: error[3], nein: error[4], uhr: error[5] } },
    ...(question ? [{ layout: "frage", f: { fenster: question[0], titel: question[1], zeile1: question[2], zeile2: question[3], frage: question[4], eingabe: "Antwort hier eingeben", uhr: "23:59" } }] : [])] });

const vote = (id: string, a: string, symbolA: string, b: string, symbolB: string, caption?: string): Theme =>
  ({ id: `wahl-${id}`, series: "entscheide", title: `${a} oder ${b}`, slides: [{ layout: "wahl", f: { a, symbolA, b, symbolB } }], ...(caption ? { caption } : {}) });

const menu = (id: string, title: string, titel: string, rows: [string, string, string, string][]): Theme =>
  ({ id: `karte-${id}`, series: "reicht", title, slides: [{ layout: "karte", f: { titel }, rows: rows.map(([art, spiel, zeit, satz]) => ({ art, spiel, zeit, satz })) }] });

const pile = (id: string, title: string, frage: string, boxes: string[], beichte?: [string, string[]]): Theme => ({
  id: `stapel-${id}`, series: "stapel", title, slides: [
    { layout: "stapel", f: { frage }, rows: boxes.map(text => ({ text })) },
    ...(beichte ? [{ layout: "beichte", f: { titel: beichte[0] }, rows: beichte[1].map(text => ({ text })) }] : [])] });

const rule = (nummer: number, regel: string, zusatz: string): Theme =>
  ({ id: `haus-${nummer}`, series: "haus", title: `§ ${nummer} ${regel.replace(/\n/g, " ")}`.slice(0, 80), slides: [{ layout: "regel", f: { nummer: String(nummer), regel, zusatz } }] });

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
  pc("monitor", "lan", "Der Monitor auf der Treppe", ["LAN_2003.bmp", "Monitor wiegt 20 Kilo.", "Trotzdem in den dritten Stock tragen?", "Ja", "Jammern", "18:30"], ["Netzwerk", "Mitspieler werden gesucht …", "Verbleibende Zeit: 2 Stunden", "Fehlend: ein Kabel, 3 Meter", "Was war dein erstes LAN-Spiel?"]),
  pc("telefon", "telefon", "Mama telefoniert", ["Modem.bmp", "Verbindung getrennt.", "Jemand hat den Hörer abgenommen. Schreien?", "Ja", "Laut ja", "17:45"], ["Einwahl", "Verbindung wird hergestellt …", "Geräusch: unvergesslich", "Kosten: fragt lieber nicht", "Wer hat bei euch immer telefoniert?"]),
  pc("cd", "cd", "CD 3 von 4", ["Installation.bmp", "Bitte CD 3 einlegen.", "CD 3 liegt bei einem Freund. Trotzdem weiter?", "Hoffen", "Hinfahren", "15:20"], ["Installation", "Dateien werden kopiert …", "Fertig: 99 Prozent", "Seit: gestern", "Welches Spiel hatte die meisten CDs?"]),
  pc("memory", "modul", "Speicherkarte voll", ["Spielstand.bmp", "Speicherkarte voll.", "Welchen Spielstand vom Bruder löschen?", "Alle", "Den besten", "14:05"], ["Speicherkarte", "Freier Platz wird gesucht …", "Gefunden: keiner", "Beste Ausrede: war schon so", "Welchen Spielstand hast du verloren?"]),
  pc("anleitung", "auto", "Die Anleitung im Auto lesen", ["Heimfahrt.bmp", "Spiel gekauft. Noch 40 Minuten Fahrt.", "Anleitung auf der Rückbank lesen?", "Ja", "Zweimal", "16:30"]),
  pc("demo", "cd", "Die Demo-CD", ["Demo-CD.bmp", "Die Demo ist zu Ende.", "Level 1 zum hundertsten Mal spielen?", "Ja", "Natürlich", "15:00"], ["Heft-CD", "Inhalt wird gelesen …", "Demos: 12", "Durchgespielt: alle, oft", "Welche Demo hast du geliebt?"]),
  pc("splitscreen", "fernseher", "Nicht auf meinen Bildschirm gucken", ["Splitscreen.bmp", "Du schaust auf meine Bildschirmhälfte!", "Schummelei zugeben?", "Nein", "Niemals", "19:10"]),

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

  // ── Vorrat vom 30.12.2026 ───────────────────────────────────────────────────────────────────────────────
  // Hausordnung
  rule(1, "Familie geht vor.", "Auch mitten in der Runde."),
  rule(2, "Niemand muss gut sein.", "Gut gelaunt reicht."),
  rule(3, "Wer weg muss, muss weg.", "Eine Begründung brauchen wir nicht."),
  rule(4, "Wer schlecht spielt, spielt richtig.", "Wir haben das jahrelang geübt."),
  rule(5, "Fragen darf man immer.", "Auch die Frage, welcher Knopf das noch mal war."),
  rule(6, "Mikro ist kein Muss.", "Tippen geht. Schweigen auch."),
  rule(7, "Zuschauen zählt als Mitmachen.", "Popcorn bitte selbst mitbringen."),
  rule(8, "Müde ist eine gültige Ausrede.", "Die Uhrzeit spielt keine Rolle."),
  rule(9, "Geschrien wird nur vor Lachen.", "Alles andere macht der Endgegner."),
  rule(10, "Wer gewinnt, prahlt höchstens fünf Minuten.", "Wer verliert, darf Ausreden erfinden."),
  rule(11, "Auf Leicht spielen ist erlaubt.", "Ist ja schließlich Feierabend."),
  rule(12, "Einschlafen im Voice-Chat ist erlaubt.", "Schnarchen wird kommentiert."),
  rule(13, "Haustiere dürfen mitreden.", "Meistens haben sie recht."),
  rule(14, "Neue werden begrüßt, nicht getestet.", "Eine Aufnahmeprüfung gibt es nicht."),
  rule(15, "Kinderstimmen im Hintergrund sind Musik.", "Meistens Schlagzeug."),
  rule(16, "Keiner spielt allein, der nicht will.", "Einfach fragen. Fragen kostet nichts."),
  rule(17, "Der Rücken entscheidet, wann Schluss ist.", "Einspruch zwecklos."),
  rule(18, "Drei Monate weg? Schön, dass du da bist.", "Erklären musst du nichts."),
  rule(19, "Alte Geschichten dürfen wiederholt werden.", "Wir haben sie sowieso vergessen."),
  rule(20, "Es ist nur ein Spiel.", "Außer bei Minigolf."),

  // Kennst du das?
  chat("anleitung", "Tutorial übersprungen", "Neues Spiel", [[A, "20:10", "Tutorial überspringe ich."], [A, "20:14", "Wie springt man?"], [B, "20:15", "Das kam im Tutorial."]]),
  chat("snack", "Kurz was holen", "Runde 2", [[B, "21:00", "Hole kurz Chips."], [A, "21:01", "Beeil dich, es geht los!"], [B, "21:09", "Hab gekocht."]]),
  chat("passwort", "Passwort vergessen", "Nach langer Pause", [[A, "20:00", "Logge mich nur schnell ein."], [A, "20:11", "Passwort falsch."], [A, "20:19", "Neues darf nicht das alte sein."], [B, "20:20", "Dann kennst du es ja jetzt."]]),
  chat("paket", "Neue Grafikkarte", "Aufrüsten", [[B, "17:00", "Neue Grafikkarte ist da!"], [A, "17:01", "Und, was spielst du?"], [B, "19:30", "Kartenspiele. Wie vorher."]]),
  chat("speichern", "Nicht gespeichert", "Drei Stunden später", [[A, "22:40", "Ich hab doch gespeichert, oder?"], [B, "22:41", "Hast du?"], [A, "22:43", "Ich geh ins Bett."]]),
  chat("schwierig", "Schwierigkeitsgrad", "Endgegner", [[A, "20:30", "Ich spiele auf Schwer."], [A, "21:15", "Auf Normal ist die Geschichte schöner."], [A, "21:50", "Leicht hat auch seinen Reiz."]]),
  chat("map", "Links oder rechts", "Orientierung", [[B, "20:22", "Gegner links!"], [A, "20:22", "Wessen links?"], [B, "20:23", "Schon gut."]]),
  chat("wecker", "Morgen früh raus", "Sonntagabend", [[B, "21:30", "Muss morgen um fünf raus."], [A, "21:31", "Dann nur eine Runde?"], [B, "01:12", "Lohnt sich jetzt auch nicht mehr."]]),
  chat("couch", "Die Decke", "Winterabend", [[A, "19:50", "Decke, Tee, Controller. Perfekt."], [A, "19:51", "Fernbedienung liegt drüben."], [A, "20:20", "Ich schau jetzt das Menü an."]]),
  chat("ladezeit", "Kurz die Augen zu", "Ladebildschirm", [[B, "22:15", "Lädt noch."], [B, "22:16", "Ich mach kurz die Augen zu."], [A, "06:30", "Guten Morgen."]]),
  chat("sammeln", "Nebenaufgaben", "Offene Welt", [[A, "20:00", "Heute mach ich die Hauptgeschichte."], [A, "23:10", "Habe 14 Pilze und ein Haus."], [B, "23:11", "Und die Geschichte?"], [A, "23:12", "Welche Geschichte?"]]),
  chat("kopfhoerer", "Kopfhörer auf", "Familienleben", [[B, "20:10", "Hat jemand was gesagt?"], [A, "20:11", "Bei uns nicht."], [B, "20:12", "Dann war es meine Familie."]]),
  chat("steuerung", "Y und Z", "Steuerung", [[A, "20:40", "Drück Y!"], [B, "20:41", "Welches Y? Controller oder Tastatur?"], [A, "20:42", "Zu spät."]]),
  chat("brueder", "Der zweite Controller", "Geständnis", [[B, "20:05", "Mein Bruder durfte früher immer mitspielen."], [A, "20:06", "Nett von dir."], [B, "20:07", "Der Controller war nicht eingesteckt."]]),
  chat("rabatt", "Zum halben Preis", "Vernunft", [[A, "12:00", "Spiel kostet nur noch die Hälfte!"], [B, "12:01", "Hast du Zeit dafür?"], [A, "12:02", "Ich hab halb so viel Geld ausgegeben."]]),
  chat("regen", "Schönes Wetter", "Samstag", [[A, "14:00", "Draußen sind 25 Grad."], [B, "14:01", "Schön. Rollo runter?"], [A, "14:01", "Ist schon unten."]]),
  chat("neffe", "Der Nachwuchs", "Familienbesuch", [[A, "15:00", "Ich zeig dem Neffen mal, wie das geht."], [A, "15:20", "Er hat mir gezeigt, wie das geht."]]),
  chat("neustart", "Aus und wieder an", "Technikabend", [[B, "20:00", "Ton geht nicht."], [A, "20:01", "Neu gestartet?"], [B, "20:01", "Natürlich."], [B, "20:09", "Jetzt geht er. Frag nicht."]]),

  // OMA erklärt
  word("buff", "Buff", "Etwas wird stärker gemacht", "Zweiter Kaffee.", "Wirkt etwa vierzig Minuten."),
  word("boss", "Endboss", "Der letzte und stärkste Gegner", "Spannbettlaken.", "Bisher ungeschlagen."),
  word("cooldown", "Cooldown", "Wartezeit, bis etwas wieder bereit ist", "Mittagsschlaf.", "Nicht abkürzbar."),
  word("quest", "Quest", "Eine Aufgabe im Spiel", "„Bringst du auf dem Rückweg Milch mit?“", "Belohnung: Hausfrieden."),
  word("sidequest", "Sidequest", "Eine Aufgabe neben der Hauptgeschichte", "Nur kurz in den Baumarkt.", "Dauer: ein Samstag."),
  word("inventar", "Inventar", "Alles, was die Spielfigur bei sich trägt", "Die Schublade mit den Kabeln.", "Man weiß nie, wann man sie braucht."),
  word("checkpoint", "Checkpoint", "Punkt, an dem es nach einem Fehler weitergeht", "Das Sofa.", "Auf dem Weg ins Bett."),
  word("npc", "NPC", "Figur, die der Computer steuert", "Wir alle vor dem ersten Kaffee.", "Hat genau drei Sätze."),
  word("patch", "Patch", "Eine Aktualisierung, die Fehler behebt", "Wärmepflaster.", "Behebt nichts, hilft aber."),
  word("bug", "Bug", "Ein Fehler im Spiel", "Meine Schuld war das nicht.", "Nie. In all den Jahren."),
  word("teamplay", "Teamplay", "Zusammen auf ein Ziel hinarbeiten", "Einer spielt, vier geben Tipps.", "Durcheinander."),
  word("skill", "Skill", "Können in einem Spiel", "Hatten wir mal. Kurz.", "Es war ein Dienstag."),
  word("meta", "Meta", "Die zurzeit stärkste Spielweise", "Was wir gerade nicht spielen.", "Und trotzdem Spaß haben."),
  word("ragequit", "Ragequit", "Wütend das Spiel verlassen", "Der Akku war leer.", "Ehrlich. Schon wieder."),
  word("clutch", "Clutch", "Allein noch die Runde retten", "Den letzten Parkplatz bekommen.", "Darüber reden wir heute noch."),
  word("esports", "E-Sport", "Wettkampf auf hohem Niveau", "Aufstehen ohne Geräusche.", "Gelingt uns selten."),
  word("dlc", "DLC", "Zusatzinhalt zum Herunterladen", "Nachschlag.", "Den nehmen wir immer."),
  word("early", "Early Access", "Ein unfertiges Spiel schon vorab spielen", "Vor dem Essen in den Topf greifen.", "Schmeckt schon ganz gut."),
  word("hitbox", "Hitbox", "Bereich, in dem ein Treffer zählt", "Der kleine Zeh und die Bettkante.", "Größer, als man denkt."),
  word("multitask", "Multitasking", "Mehrere Dinge gleichzeitig erledigen", "Zocken und auf die Waschmaschine hören.", "Profis erkennen den Schleudergang."),

  // Weißt du noch?
  pc("disk", "diskette", "Diskette beschriften", ["Diskette.bmp", "Diskette ist voll.", "Hausaufgaben löschen und Platz für ein Spiel machen?", "Ja", "Sofort", "16:00"], ["Diskette", "Daten werden gelesen …", "Geräusch: beruhigend", "Größe: 1,44 MB", "Was war auf deiner Lieblingsdiskette?"]),
  pc("cheats", "zettel", "Der Zettel mit den Cheats", ["Cheats.txt", "Cheat-Code erkannt.", "Trotzdem behaupten, du hättest es allein geschafft?", "Klar", "Immer", "17:15"], ["Notizzettel", "Codes werden gesucht …", "Quelle: Schulhof", "Funktioniert: manchmal", "Welchen Cheat kannst du heute noch auswendig?"]),
  pc("pusten", "modul", "Ins Modul pusten", ["Modul.bmp", "Spiel startet nicht.", "Kräftig ins Modul pusten?", "Pusten", "Fester pusten", "14:30"], ["Reparatur", "Kontakte werden gereinigt …", "Methode: Atemluft", "Nutzen: nie bewiesen", "Welches Spiel musstest du immer anpusten?"]),
  pc("roehre", "fernseher", "Der kleine Fernseher", ["Kinderzimmer.bmp", "Bildschirmgröße: ein Schuhkarton", "Zu viert davorsetzen?", "Ja", "Rutsch mal", "15:45"], ["Fernseher", "Kanal wird gesucht …", "Abstand laut Mama: zu nah", "Abstand laut uns: genau richtig", "Was lief bei euch auf dem kleinen Fernseher?"]),
  pc("icq", "rechner", "Das Geräusch im Messenger", ["Messenger.bmp", "Neue Nachricht!", "So tun, als wärst du nicht die ganze Zeit online?", "Ja", "Bin kurz weg", "19:20"], ["Kontaktliste", "Freunde werden geladen …", "Online: alle", "Hausaufgaben: später", "Welchen Spitznamen hattest du damals?"]),
  pc("kabel", "modul", "Ein Meter zu kurz", ["Controllerkabel.bmp", "Kabel zu kurz.", "Konsole vom Regal reißen?", "Nein", "Zu spät", "18:05"], ["Kabel", "Länge wird gemessen …", "Vorhanden: 2 Meter", "Benötigt: 3 Meter", "Was hat bei euch ein Kabel gekostet?"]),
  pc("heft", "heft", "Die Komplettlösung", ["Loesungsheft.bmp", "Du steckst fest.", "Zum Kiosk radeln und das Heft mit der Lösung kaufen?", "Ja", "Nur blättern", "16:50"], ["Zeitschrift", "Seite wird gesucht …", "Seite 74: Lösung, Teil 1", "Teil 2: nächsten Monat", "An welcher Stelle hast du ewig festgehangen?"]),
  pc("videothek", "regal", "Leihspiel am Wochenende", ["Videothek.bmp", "Ausgeliehen bis Montag.", "Spiel in zwei Tagen durchspielen?", "Ja", "Ohne Schlaf", "17:30"], ["Leihfrist", "Zeit wird berechnet …", "Übrig: ein Wochenende", "Spielstand vom Vorgänger: vorhanden", "Welches Spiel hast du dir am häufigsten geliehen?"]),
  pc("drucker", "heft", "Kopierschutz im Handbuch", ["Handbuch.bmp", "Bitte Wort 3 auf Seite 12 eingeben.", "Handbuch in der ganzen Wohnung suchen?", "Seufzen", "Suchen", "15:10"], ["Abfrage", "Eingabe wird geprüft …", "Versuch: 3 von 3", "Handbuch: beim Kumpel", "Hast du deine alten Handbücher noch?"]),
  pc("sommer", "sommer", "Sommerferien 1999", ["Sommerferien.bmp", "Noch 41 Tage Ferien.", "Alle vor dem Bildschirm verbringen?", "Ja", "Mit Eis", "10:00"], ["Ferienplan", "Pläne werden geladen …", "Termine: keine", "Sonnenbrand: auch keiner", "Welches Spiel war dein Sommer?"]),

  // Entscheide dich
  vote("snack", "Tee", "tasse", "Kakao", "herz", "Was gehört zur Decke auf dem Sofa?"),
  vote("tagnacht", "Sonntag früh", "sonne", "Freitagnacht", "mond", "Wann zockst du am liebsten?"),
  vote("neualt", "Neues Spiel", "sonne", "Alter Liebling", "herz", "Etwas Neues anfangen oder zum zehnten Mal das alte?"),
  vote("story", "Geschichte", "tasse", "Action", "schwert"),
  vote("karte", "Karte offen", "netz", "Einfach loslaufen", "sonne", "Und wer hat sich trotzdem verlaufen?"),
  vote("sammeln", "Alles sammeln", "pokal", "Schnell durch", "schwert", "Hundert Prozent oder Abspann?"),
  vote("disc", "Disc im Regal", "pokal", "Download", "netz"),
  vote("chat", "Mikro an", "netz", "Nur tippen", "pad"),
  vote("heimlich", "Schleichen", "mond", "Reinrennen", "schwert", "Am Ende rennen sowieso alle."),
  vote("tier", "Pferd", "sonne", "Schnellreise", "netz", "Landschaft genießen oder sofort da sein?"),
  vote("dialog", "Alles lesen", "tasse", "Wegdrücken", "schwert", "Und worum ging es dann eigentlich?"),
  vote("rolle", "Magie", "mond", "Schwert", "schwert"),
  vote("gemuet", "Bauernhof", "sonne", "Weltraum", "mond", "Wo geht es nach Feierabend hin?"),

  // Reicht für heute
  menu("bauen", "Karte für Bauherren", "Baustelle", [["Vorspeise", "Minecraft", "1 Std.", "Ein Haus geht immer"], ["Für Zahnradfreunde", "Factorio", "Open End", "Vorsicht, macht satt und süchtig"], ["Deftig", "Satisfactory", "2 Std.", "Fließbänder in Soße"]]),
  menu("meer", "Karte vom Meer", "Fischkarte", [["Fang des Tages", "Sea of Thieves", "2 Std.", "Segeln, singen, untergehen"], ["Vom Floß", "Raft", "2 Std.", "Hai inklusive"], ["Leichte Kost", "DREDGE", "1 Std.", "Angeln, leicht gruselig, für einen"]]),
  menu("weltall", "Karte aus dem All", "Bordküche", [["Für den Tisch", "Astroneer", "2 Std.", "Zusammen fremde Planeten umgraben"], ["Scharf gewürzt", "Helldivers 2", "40 Min.", "Vorsicht, die eigenen Leute"], ["Für einen allein", "Outer Wilds", "2 Std.", "Bitte nichts vorher nachlesen"]]),
  menu("wohnzimmer", "Karte fürs Wohnzimmer", "Sofakarte", [["Fingerfood", "Ultimate Chicken Horse", "30 Min.", "Fallen bauen, selbst reinfallen"], ["Vom Grill", "Gang Beasts", "20 Min.", "Prügeln wie Götterspeise"], ["Für die Runde", "Heave Ho", "30 Min.", "Festhalten, nicht loslassen"]]),
  menu("zuzweit2", "Noch eine Karte für zwei", "Zweiertisch", [["Mit viel Gefühl", "Unravel Two", "1 Std.", "Zwei Wollknäuel, ein Faden"], ["Großes Kino", "A Way Out", "2 Std.", "Ausbruch nur zu zweit"], ["Pikant", "Cuphead", "30 Min.", "Schön anzusehen, schwer zu kauen"]]),
  menu("ruhe", "Karte zum Runterkommen", "Schonkost", [["Klare Brühe", "Mini Metro", "20 Min.", "Linien ziehen, durchatmen"], ["Hausgemacht", "Unpacking", "1 Std.", "Fremde Kisten, eigene Ruhe"], ["Süßspeise", "A Short Hike", "1 Std.", "Ein Berg, kein Muskelkater"]]),
  menu("ueberleben", "Karte für Überlebende", "Notvorrat", [["Nordisch", "Valheim", "2 Std.", "Met brauen, Troll verärgern"], ["Aus dem Garten", "Grounded", "2 Std.", "Spinnen in Originalgröße"], ["Resteessen", "Don’t Starve Together", "1 Std.", "Der Name ist Programm"]]),
  menu("party", "Karte für viele", "Großer Tisch", [["Zum Reden", "Among Us", "20 Min.", "Vertrauen ist aus"], ["Mit Stift", "Gartic Phone", "30 Min.", "Malen kann hier keiner"], ["Bunte Platte", "Jackbox Party Packs", "45 Min.", "Das Handy ist der Controller"]]),
  menu("nochmal", "Karte für „nur noch eine“", "Nachschlag", [["Häppchen", "Vampire Survivors", "30 Min.", "Mehr als laufen musst du nicht"], ["Mit Karten", "Slay the Spire", "1 Std.", "Noch ein Versuch, dann Schluss"], ["Feurig", "Hades", "40 Min.", "Sterben gehört zum Menü"]]),
  menu("fahren", "Karte für unterwegs", "Raststätte", [["Lange Strecke", "Euro Truck Simulator 2", "Open End", "Radio an, Blinker links"], ["Schlammig", "SnowRunner", "2 Std.", "Eine Lieferung, ein Abend"], ["Schnelle Nummer", "Mario Kart 8 Deluxe", "20 Min.", "Freundschaften auf eigene Gefahr"]]),
  menu("klassiker", "Karte nach Großmutters Art", "Omas Klassiker", [["Seit Jahren beliebt", "Left 4 Dead 2", "1 Std.", "Zu viert durch die Zombies"], ["Immer frisch", "Tetris", "10 Min.", "Der lange Stein kommt gleich"], ["Aus dem Tontopf", "Terraria", "2 Std.", "Graben, bis es dunkel wird"]]),

  // Stapel der Schande
  pile("bundle", "Im Bündel mitgekauft", "Welches Spiel kennst du nur aus deiner Bibliothek?", ["War im Bündel dabei", "Gratis mitgenommen", "Noch nie gestartet", "Wie heißt das hier?", "Sieht aber gut aus"]),
  pile("rollenspiel", "Das lange Rollenspiel", "Bei welchem Spiel hast du nach zehn Stunden aufgehört?", ["Das ist erst der Prolog", "Figur erstellt: 3 Std.", "Pferd benannt", "Hauptquest vergessen"], ["Zwischenstand", ["Spielzeit: 10 Stunden", "Fortschritt: 4 Prozent", "Neue Figur angefangen", "Zweites Kapitel sehen"]]),
  pile("neustart", "Schon dreimal angefangen", "Welches Spiel fängst du immer wieder von vorn an?", ["Anfang: auswendig", "Mitte: nie gesehen", "Ende: ein Gerücht", "Neuer Versuch: im Urlaub"]),
  pile("familie", "Fürs Kind gekauft", "Welches Spiel hast du „fürs Kind“ gekauft?", ["Ab 6 Jahren", "Spielt jetzt der Papa", "Das Kind wollte ein Pony", "Bestzeit: Papa"]),
  pile("urlaub", "Für den Urlaub geplant", "Was wolltest du im letzten Urlaub endlich spielen?", ["Eingepackt: 6 Spiele", "Gespielt: Uno", "Akku: leer", "Ladekabel: zu Hause"], ["Urlaubsbilanz", ["Konsole mitgenommen", "Konsole getragen", "Konsole zurückgebracht", "Konsole eingeschaltet"]]),
  pile("vorbestellt", "Vorbestellt und vergessen", "Welches Spiel musstest du unbedingt am ersten Tag haben?", ["Vorbestellt mit Bonus", "Extra Urlaub genommen", "Update: 80 GB", "Danach war Montag"]),
  pile("regal", "Noch in Folie", "Welches Spiel steht bei dir noch in Folie im Regal?", ["Wertanlage, sagt er", "Folie: unversehrt", "Preisschild: noch in Mark", "Nicht anfassen!"]),
  pile("koop", "Allein geht es nicht weiter", "Welches Koop-Spiel wartet noch auf den zweiten Spieler?", ["Mitspieler: verhindert", "Termin: nächsten Monat", "Letzter Stand: 2022", "Wir machen das noch!"], ["Koop-Plan", ["Spiel gekauft: beide", "Termin gesucht: oft", "Kapitel 1 geschafft", "Kapitel 2 schaffen"]]),
  pile("handy", "Nur für die Bahn", "Welches Handyspiel hat dich am meisten Zeit gekostet?", ["Nur für die Bahn", "Haltestelle verpasst", "Level 1.204", "Kein Problem, ehrlich"]),
  pile("retro", "Der alte Karton", "Welches Spiel würdest du sofort vom Dachboden holen?", ["Karton: Weihnachten?", "Doch Spiele!", "Ein Controller klebt", "Netzteil fehlt"]),
];
