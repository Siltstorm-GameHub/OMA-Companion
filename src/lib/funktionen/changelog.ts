/**
 * Änderungsprotokoll für /funktionen ("Was sich getan hat"). Wird von Claude Code bei jeder für User
 * sichtbaren Änderung mitgepflegt (Regel in AGENTS.md) und geht mit dem Deploy live — genau dann,
 * wenn auch die Änderung live ist. Neueste Einträge OBEN anfügen.
 *
 * - feature: Slug aus catalog.ts ("allgemein" = betrifft die ganze App)
 * - kind: "neu" (neue Funktion) · "update" (neu oder verbessert) · "fix" (Fehler behoben)
 * - title: Kurztitel (bis 60 Zeichen), ohne den Namen der Funktion — steht in der Liste, der Text erst beim Antippen
 * - highlight: true = großes Bild oben in der Woche. Nur für wirklich Großes, höchstens 3 je Woche
 * - image: optional, Bild fürs Highlight (Pfad unter /public), sonst das Bild der Funktion bzw. ihres Bereichs
 * - text: ein, zwei Sätze für User — was sich für sie ändert, nicht wie es gebaut ist
 * - details: optional, Markdown, aufklappbar
 * - fixes: optional, Nummern von Feedback-Meldungen (#42), die damit erledigt sind — nach dem Deploy
 *   stehen sie automatisch auf "behoben"/"umgesetzt" und die Meldenden bekommen Bescheid
 *
 * Bewusst ohne Imports: wird auch von Client-Komponenten genutzt. Ein Test (changelog.test.ts) prüft
 * Datum, Slugs und Pflichtfelder.
 */

export type ChangelogKind = "neu" | "update" | "fix";

export interface ChangelogEntry {
  /** YYYY-MM-DD (Tag des Deploys) */
  date: string;
  feature: string;
  kind: ChangelogKind;
  /** Kurztitel, max. 60 Zeichen */
  title: string;
  highlight?: boolean;
  /** Bild fürs Highlight (Pfad unter /public) */
  image?: string;
  text: string;
  details?: string;
  fixes?: number[];
}

export const CHANGELOG_GENERAL = "allgemein";

export const CHANGELOG: ChangelogEntry[] = [
  {
    date: "2027-01-02", feature: "obs-overlay", kind: "update",
    title: "Turnier-Ansicht schon eine Stunde vorher",
    text: "Streamst du ein Event oder spielst mit, zeigt dein Overlay die Turnier-Ansicht jetzt ab einer Stunde vor dem Start statt erst 30 Minuten vorher. Das gilt in OBS und in OMA Hub Studio. Ein Event, das gerade läuft, behält Vorrang.",
  },
  {
    date: "2027-01-02", feature: "omageddon", kind: "fix",
    title: "Controller in den Menüs zuverlässiger",
    text: "Beim Levelaufstieg und am Küchentisch kommst du jetzt mit dem Controller an jeden Knopf, auch ans Verkaufen. Die Auswahl geht nach einem Kauf nicht mehr verloren, und kurze Tastendrücke kommen auch an, wenn das Bild ruckelt.",
  },
  {
    date: "2027-01-02", feature: "omageddon", kind: "fix",
    title: "Levelaufstieg wieder scharf",
    text: "Der Bildschirm beim Levelaufstieg braucht viel weniger Grafikspeicher. Auf manchen Rechnern, vor allem in Microsoft Edge, war er verschwommen oder unvollständig.",
  },
  {
    date: "2027-01-02", feature: "blocks", kind: "update",
    title: "Wischen nach unten bleibt in der Spur",
    text: "Wischst du am Handy schnell nach unten, rutscht der Stein nicht mehr aus Versehen nach links oder rechts. Hinschieben und fallen lassen klappt weiter in einem Zug.",
  },
  {
    date: "2027-01-02", feature: "blocks", kind: "update",
    title: "Leisere Musik, passende Geräusche",
    text: "Die Musik ist bei gleicher Einstellung nur noch etwa halb so laut. In der Pause läuft sie gedämpft weiter, statt abzubrechen. Alle Geräusche sind neu und auf das Lied gestimmt.",
  },
  {
    date: "2027-01-02", feature: "soundtrack", kind: "neu",
    title: "Alle Lieder zum Reinhören",
    text: "Im OMA Hub unter Downloads findest du jetzt unseren Soundtrack. Hör dir alle sieben Lieder an und lade dir deine Favoriten kostenlos beim Original auf Pixabay herunter.",
  },
  {
    date: "2027-01-02", feature: "events", kind: "neu",
    title: "Jedes Event hat seinen Song",
    text: "Auf der Eventseite kannst du dir jetzt den Event-Song anhören. In den Streams zum Event läuft er im Intro, in der Pause und bei der Siegerehrung, wenn der Streamer die Musik eingeschaltet hat.",
    details: "Wer ein Event oder eine Reihe leitet, wählt den Song beim Verwalten im Reiter **Overlay**. Ohne Wahl schlägt die App ein passendes Lied vor.",
  },
  {
    date: "2027-01-02", feature: "blocks", kind: "update",
    title: "Neue Musik: Drum and Bass",
    text: "Beim Spielen läuft jetzt ein richtiger Drum-and-Bass-Song. Mit dem Level wird er etwas schneller, und wird dein Feld eng, zieht er noch einmal an.",
  },
  {
    date: "2027-01-02", feature: "rewind", kind: "neu",
    title: "Mit Musik, auch im Video",
    text: "OMA Rewind und Dein Replay laufen jetzt mit ruhiger Hintergrundmusik. Mit dem Kopfhörer oben rechts schaltest du sie aus. Teilst du alles als Video, ist sie auf Wunsch gleich mit drin.",
  },
  {
    date: "2027-01-02", feature: "obs-overlay", kind: "neu",
    title: "Musik für Pause, Intro und Outro",
    text: "Unter „Anpassen“ kannst du ruhige Musik für Pause, Intro, Outro und Rewind einschalten und ihre Lautstärke wählen. In der Clip-Szene kommen kurze Klänge zwischen den Clips dazu. In OMA Hub Studio stellst du die Musik ab Version 1.13.0 getrennt davon im Programm ein. Von allein spielt nichts.",
  },
  {
    date: "2027-01-01", feature: "obs-overlay", kind: "update",
    title: "Einfacher, mit fertigen Setups",
    text: "Die Overlay-Seite hat jetzt drei Bereiche: Steuern, Anpassen und In OBS einrichten. Du wählst ein fertiges Setup im Stil OMA Glas und schaltest, verschiebst oder vergrößerst die Kacheln. Event-Looks kommen immer von selbst. Im Profil führt ein einziger Knopf dorthin.",
    details: "Deine OBS-Links bleiben gleich. Kacheln lassen sich jetzt bis ganz in die Ecken ziehen. Dein Overlay in OBS wechselt auf **OMA Glas**, die Kacheln behalten Platz und Größe. Andere Stile, eigene Farben, Kamera-Szene, Kamera-Rahmen und Alert-Texte gibt es in **OMA Hub Studio**. Was du dort gestaltet hast, bleibt unverändert und wird von der Webseite nicht mehr überschrieben. Alte feste Links zur Kamera-Szene zeigen die Spiel-Szene.",
  },
  {
    date: "2027-01-01", feature: "blocks", kind: "update",
    title: "Erst zur Startseite, dann ins Spiel",
    text: "Von der Games-Seite kommst du jetzt zuerst auf die Startseite von OMA Blocks mit Monatsziel, Versus und Rangliste. Nach jeder Runde bringt dich ein Knopf dorthin zurück, solo und im Versus.",
  },
  {
    date: "2026-12-31", feature: "community-jobs", kind: "update",
    title: "Neu aufgebaut mit persönlichen Vorschlägen",
    text: "Das Büro zeigt dir jetzt zuerst Vorschläge, die zu dir passen, zum Beispiel zu deinen Events. Alle Werkzeuge wie Rückblick, Interview oder Collage öffnest du mit einem Tipp, und deine Entwürfe stehen getrennt von dem, was schon online ist.",
    details: "Trainings, Hilfe-Anfragen und Mentees haben unter **Anderen helfen** eine eigene Seite. Statt der gelben Zahl im Menü zeigt dir jetzt ein kleiner Punkt, dass es neue Vorschläge gibt.",
  },
  {
    date: "2026-12-31", feature: "obs-overlay", kind: "update",
    title: "Clips aus Spielen ab 18 laufen mit",
    text: "Clips aus Spielen ab 18 können jetzt im Overlay laufen, ohne dass Twitch einen Alters-Hinweis davorsetzt. Ob dein Overlay sie zeigt, entscheidest du selbst. Damit deine eigenen dabei sind, melde dich einmal neu mit Twitch an.",
    details: "Der Schalter **Clips ab 18 zeigen** steht unter **Szenen** bei Intro · Clips · Outro und ist anfangs an. Den Link zur Anmeldung findest du in den Overlay-Einstellungen unter **Mehr** bei deinen Clips. Das gilt auch für Kanäle mit einer Inhaltskennzeichnung. Ohne neue Anmeldung bleiben diese Clips wie bisher draußen, alle anderen laufen unverändert. Einzelne Clips kannst du weiterhin ausschließen.",
  },
  {
    date: "2026-12-31", feature: "rang-punkte", kind: "update",
    title: "Erst ab 3 Teilnehmenden",
    text: "Rang-Punkte gibt es bei allen Events nur noch, wenn mindestens 3 Leute mitgespielt haben. Münzen und Tabellenpunkte bekommst du weiterhin immer. Schon abgeschlossene Events ändern sich nicht.",
  },
  {
    date: "2026-12-31", feature: "events-verwalten", kind: "neu",
    title: "Challenges schließen sich selbst ab",
    text: "Mods können Challenges und die Runden einer Challenge-Reihe automatisch abschließen lassen. Nach der Meldefrist bleiben 48 Stunden zum Prüfen, dann steht das Ergebnis fest und die Belohnungen werden verteilt.",
    details: "Bei diesen Challenges zählt ein Ergebnis nur mit Screenshot. Wer das Event verwaltet, bekommt zu Beginn der Prüfzeit Bescheid und kann den Abschluss jederzeit anhalten oder selbst machen. Runden ohne ein einziges Ergebnis gelten als „Fand nicht statt“.",
  },
  {
    date: "2026-12-31", feature: "turniere", kind: "fix",
    title: "Nachzügler sind auch in der nächsten Runde dabei",
    text: "Wer erst in eine laufende Runde einer Challenge-Reihe eingestiegen ist, fehlte bisher oft in der nächsten. Jetzt bist du dort gleich mit angemeldet, wenn die Reihe Teilnehmer übernimmt. Abmelden kannst du dich wie immer.",
  },
  {
    date: "2026-12-31", feature: "events", kind: "update",
    title: "Challenges heißen jetzt auch so",
    text: "Events, bei denen jeder für sich spielt und sein Ergebnis selbst meldet, erkennst du jetzt am Label „Challenge“. Auf der Eventseite steht, bis wann du spielen und bis wann du dein Ergebnis melden kannst.",
    details: "Auch bei einzelnen Challenges kannst du nach dem Ende noch nachträglich einsteigen und Ergebnisse nachreichen, bis die Challenge abgeschlossen wird oder die Meldefrist vorbei ist, höchstens 5 Tage lang. Ein Community-Ziel wird deshalb erst mit dem Abschluss abgerechnet.",
  },
  {
    date: "2026-12-31", feature: "events-verwalten", kind: "neu",
    title: "Meldefrist für Challenges",
    text: "Beim Erstellen und Bearbeiten von Challenges und Challenge-Reihen legst du fest, bis wann nach dem Ende noch Ergebnisse gemeldet werden können, höchstens 5 Tage. Du selbst kannst auch danach noch welche eintragen.",
  },
  {
    date: "2026-12-31", feature: "turniere", kind: "fix",
    title: "Nachträglich einsteigen und Ergebnis melden",
    text: "Wer erst nach dem Ende einer Challenge-Runde eingestiegen ist, konnte bisher kein Ergebnis melden. Jetzt bist du nach dem Einsteigen sofort im Match dabei.",
  },
  {
    date: "2026-12-30", feature: "events-verwalten", kind: "update",
    title: "Kandidaten von Umfragen ausschließen",
    text: "Bei deinen eigenen Events kannst du jetzt einzelne Mitglieder aus einer laufenden Umfrage nehmen, ohne sie für das ganze Event zu disqualifizieren. Schon abgegebene Stimmen für sie fallen weg, und wer so abgestimmt hat, kann neu wählen.",
  },
  {
    date: "2026-12-30", feature: "profil", kind: "fix",
    title: "Gelöschte Konten bleiben gelöscht",
    text: "Löschst du dein Konto und bleibst auf dem Discord-Server, tauchst du nicht mehr von allein wieder in der App auf. Ein neues, leeres Konto gibt es nur, wenn du dich selbst wieder anmeldest.",
  },
  {
    date: "2026-12-30", feature: "funktionen", kind: "update",
    title: "Funktionen-Seite mit Bildern und weniger Text",
    text: "Die Seite „Funktionen“ ist übersichtlicher: Neuerungen sind nach Wochen sortiert und zeigen erst nur eine kurze Überschrift. Tipp sie an, um mehr zu lesen. Unter „Entdecken“ findest du alle Funktionen nach Bereichen und Antworten auf häufige Fragen.",
  },
  {
    date: "2026-12-29", feature: "uebersicht", kind: "update",
    title: "Rangliste zwischen Monat und All-Time umschalten",
    text: "In der Rangliste auf der Übersicht kannst du jetzt zwischen dem laufenden Monat und All-Time umschalten. Geöffnet wird immer der Monat. Am Computer steht sie jetzt links im breiten Bereich, und deine Reihen stehen rechts ganz oben.",
  },
  {
    date: "2026-12-29", feature: "blocks", kind: "update",
    title: "Neue Musik mit echten Instrumenten",
    text: "OMA Blocks klingt neu: Die Musik kommt jetzt mit Gitarre, E-Piano, Marimba und richtigem Schlagzeug, hat einen neuen Mittelteil, und die Melodie hörst du schon ab Level 2. Wird es eng auf dem Feld, treibt die Musik hörbar an.",
  },
  {
    date: "2026-12-29", feature: "gameswipe", kind: "update",
    title: "Mehr Infos vorne auf der Karte",
    text: "Die Karten in OMA GameSwipe zeigen jetzt gleich vorne, worum es im Spiel geht und wann es erscheint oder erschienen ist. Karten, die bisher halb leer waren, zeigen zusätzlich zwei Bilder aus dem Spiel.",
  },
  {
    date: "2026-12-29", feature: "omageddon", kind: "update",
    title: "Hildes Suppe ist ausgeglichener",
    text: "Hildes Suppe ist ausgeglichener: Nach jeder Suppe dauert es 3 Sekunden, bis die nächste fallen kann, und höchstens 3 liegen gleichzeitig herum. In Wellen mit vielen Gegnern heilt sie dadurch weniger.",
  },
  {
    date: "2026-12-29", feature: "omageddon", kind: "neu",
    title: "Zwei neue Endgegner für die Geschichten",
    text: "Zwei neue Endgegner für die Geschichten in OMAgeddon: Der Holzwurm taucht unter dem Boden ab und bricht unter dir hervor. Der alte Server lässt ein Echo deinen eigenen Weg nachlaufen, zieht dich zurück und lässt zum Schluss Teile des Bodens ausfallen.",
  },
  {
    date: "2026-12-29", feature: "omageddon", kind: "update",
    title: "Alle Räume neu gezeichnet",
    text: "Die Räume in OMAgeddon sind rundum neu gezeichnet: Böden, Möbel, Wände und alles, was sich bewegt. Die türkisen Striche auf dem Boden sind weg.",
    details: "Auf dem Boden gibt es gewebte Teppiche, dichte Wiesen, Dielen mit Astlöchern und Pfützen, die alle verschieden aussehen. Jeder Gartenzwerg, jeder Verkaufstisch und jeder Tisch an der Raststätte ist anders, ebenso die Fernseher im Keller und die Bänke im Kurpark. Neu sind auch Tapeten, Kamin, Herd, Spüle und Serverschränke, ebenso Tauben, Schmetterlinge, Autos, die Landschaft vor dem Busfenster und der Kram zum Wegstoßen.",
  },
  {
    date: "2026-12-29", feature: "omageddon", kind: "update",
    title: "Küchenwunder wirft mit Kartoffeln und Pommes",
    text: "Das Küchenwunder 3000 hat das Rezept geändert: Im Endlos-Modus von OMAgeddon wirft es jetzt mit Kartoffeln und Pommes. Kartoffel-Aim gibt es also ab sofort auch als Gegner.",
  },
  {
    date: "2026-12-29", feature: "uebersicht", kind: "update",
    title: "Übersicht am Computer aufgeräumt",
    text: "Die Übersicht ist am Computer aufgeräumter: Events und Clips stehen links, Rangliste, Teams, Reihen, Quests und Gameserver rechts. Die großen leeren Flächen dazwischen sind weg.",
  },
  {
    date: "2026-12-29", feature: "allgemein", kind: "neu",
    title: "Teilen für Instagram, TikTok, WhatsApp und mehr",
    text: "Beim Teilen wählst du jetzt, wohin es geht: Instagram, TikTok, YouTube Shorts, WhatsApp oder Discord. Format, Ränder und Text passen sich an.",
    details:
      "- **TikTok, Shorts und Reels:** Rechts und unten bleibt Platz, damit Knöpfe und Beschreibung nichts verdecken.\n" +
      "- **YouTube Shorts:** Titel und Beschreibung sind getrennt und lassen sich einzeln kopieren. Shorts gibt es nur als Video, also bei Events und Reihen.\n" +
      "- **WhatsApp:** kurzer Text mit Link, wahlweise für Status oder Chat.\n" +
      "- **Discord:** Text ohne Hashtags, und Videos bleiben klein genug zum Hochladen ohne Nitro.",
  },
  {
    date: "2026-12-29", feature: "allgemein", kind: "update",
    title: "Teilen mit einem großen Knopf",
    text: "Das Teilen ist einfacher: Du siehst nur noch Ziel, Vorschau und einen großen Knopf. Wer mehr einstellen möchte, tippt auf „Anpassen“.",
    details:
      "- **Vorschau:** Mehrere Bilder wischst du direkt in der großen Vorschau durch.\n" +
      "- **Anpassen:** Hier liegen Format, Tempo und Umfang („Kurz & knapp“, „Alles“ oder „Eigene Auswahl“). Bei der eigenen Auswahl hakst du Folien an und ziehst sie in deine Reihenfolge.\n" +
      "- **Beitragstext:** Kopieren geht mit einem Tipp, über den Stift änderst du ihn vorher.\n" +
      "- **Videos:** Zahlen zählen hoch, Bestwerte und Ranglisten erscheinen nacheinander. Folien und Animation sehen jetzt aus wie aus einem Guss.\n" +
      "- **Am Computer:** Die Vorschau steht links, die Einstellungen rechts daneben.\n" +
      "- **Bedienung:** Die Knöpfe sind größer, und die Umschalter gehen auch mit den Pfeiltasten.",
  },
  {
    date: "2026-12-29", feature: "clips", kind: "update",
    title: "Mehrere Sieger beim Clip des Monats wechseln sich ab",
    text: "Teilen sich mehrere Clips den ersten Platz beim Clip des Monats oder Clip des Jahres, wechseln sie sich auf der Übersicht jetzt stündlich ab. Die anderen Sieger stehen in Gold direkt darunter.",
  },
  {
    date: "2026-12-29", feature: "allgemein", kind: "neu",
    title: "Dein Event als Video zum Teilen", highlight: true, image: "/funktionen/teilen.webp",
    text: "Beim Teilen von Events und Reihen gibt es jetzt ein Video über deinen eigenen Weg: mit deinem Platz, deinem größten Sprung und deinen besten Momenten. Wähle dafür „Video“ und schalte „Mein eigener Weg“ ein. Dazu bekommst du einen fertigen Beitragstext zum Kopieren.",
    details:
      "- **Beitragstext:** Sieger, Bestwerte, nächster Termin, Link und Hashtags stehen schon drin. Wer auf Bildkarten nicht mit Namen erscheinen möchte, steht auch hier nicht mit Namen drin.\n" +
      "- **Tempo:** Videos gibt es in Kurz, Normal und Ausführlich.",
  },
  {
    date: "2026-12-29", feature: "turniere", kind: "neu",
    title: "Reel zeigt die Rangliste von Match zu Match",
    text: "Auch bei einzelnen Events zeigt das Reel jetzt, wie sich die Rangliste von Match zu Match verschiebt. Das geht bei Events, in denen Werte gesammelt werden, und im Liga-Modus nach jedem Spieltag, sobald mindestens zwei davon gespielt sind.",
  },
  {
    date: "2026-12-29", feature: "omageddon", kind: "neu",
    title: "OMAgeddon ist keine Testversion mehr",
    text: "OMAgeddon ist keine Testversion mehr. Belohnungen für die Endlos-Rangliste gibt es ab Januar: Der erste Monat, der zählt, ist der Januar 2027, ausgezahlt wird Anfang Februar.",
  },
  {
    date: "2026-12-29", feature: "allgemein", kind: "fix",
    title: "Videos lassen sich vor- und zurückspulen",
    text: "Erstellte Videos lassen sich jetzt vor- und zurückspulen, und Instagram übernimmt sie vollständig statt nur mit der ersten Folie. Das gilt für Reels von Events und Reihen und für die Videos aus OMA Rewind. Ältere Videos musst du dafür neu erstellen.",
  },
  {
    date: "2026-12-29", feature: "eventreihen", kind: "neu",
    title: "Reihen als Bilder oder Reel teilen",
    text: "Beim Teilen einer Reihe kannst du jetzt mehrere Bilder auswählen oder daraus ein Reel machen, in dem sich die Platzierungen von Termin zu Termin verschieben.",
    details:
      "- **Bilder:** Tabelle, Verlauf der Platzierungen, Zahlen, Bestwerte, Termin-Sieger, deine eigene Bilanz und die nächsten Termine. Nach dem Saisonende sind die Statistiken schon ausgewählt.\n" +
      "- **Reel:** Deine Auswahl wird zu einem einzigen Video. Der Verlauf läuft darin als Animation: Du siehst, wer aufsteigt, wer zurückfällt und wer am Ende vorn liegt. Das geht, sobald zwei Termine gespielt sind.",
  },
  {
    date: "2026-12-29", feature: "turniere", kind: "update",
    title: "Weitere Bilder beim Teilen eines Events",
    text: "Beim Teilen eines Events kannst du weitere Bilder dazunehmen: vorher einen Überblick und wer dabei ist, nach dem Abschluss Rangliste, Zahlen, Bestwerte und deine eigene Bilanz. Auf Wunsch wird daraus ein Reel, also ein einziges Video.",
  },
  {
    date: "2026-12-29", feature: "funktionen", kind: "update",
    title: "Bescheid bei Antworten und bestätigtem Feedback",
    text: "Du bekommst jetzt auch Bescheid, wenn das Team dein gemeldetes Problem bestätigt oder deinen Wunsch einplant. Schreibst du eine Antwort unter ein Feedback, sieht das Team sie sofort als neu.",
  },
  {
    date: "2026-12-29", feature: "community-jobs", kind: "update",
    title: "Büro ohne Jobs und Wochengehalt",
    text: "Die Community-Jobs mit Wochengehalt und Ansehen gibt es nicht mehr. Das Büro bleibt und ist jetzt dein Studio für Beiträge, Trainings und Anleitungen im Community-Board.",
    details:
      "- Freigeschaltete Titel und Rahmen behältst du.\n" +
      "- Es gibt kein Tageslimit für Beiträge und keine Einsprüche gegen Bewertungen mehr.\n" +
      "- Für das Bewerten von Beiträgen bekommst du weiterhin 5 Münzen, höchstens fünfmal am Tag.\n" +
      "- Die Discord-Rollen für das Ansehen entfallen.",
  },
  {
    date: "2026-12-29", feature: "omageddon", kind: "update",
    title: "Erle, Kleinholz und Siltstorm nur in ihrer Kampagne",
    text: "Erle, Kleinholz und Siltstorm sitzen in OMAgeddon nur noch in ihrer eigenen Kampagne in den Räumen, nicht mehr im Endlos-Modus oder in anderen Geschichten.",
  },
  {
    date: "2026-12-29", feature: "rewind", kind: "fix",
    title: "Story zeigt wieder Fortschritt und Knöpfe",
    text: "In OMA Rewind und Dein Replay siehst du beim Ansehen als Story wieder den Fortschritt und die Knöpfe zum Teilen und Schließen. Sie waren von der Kopfzeile verdeckt.",
  },
  {
    date: "2026-12-29", feature: "events-verwalten", kind: "update",
    title: "Hinweis auf fehlende Discord-Ankündigung",
    text: "In der Eventliste unter „Verwalten“ siehst du jetzt, wenn ein anstehendes Event noch nicht im Discord angekündigt ist.",
  },
  {
    date: "2026-12-29", feature: "wer-wir-sind", kind: "neu",
    title: "Neue Seite „Wer wir sind“",
    text: "Auf der neuen Seite „Wer wir sind“ stellen wir unsere Community vor. Sie ist ohne Anmeldung sichtbar, also schick sie gern weiter, wenn jemand fragt, was OMA eigentlich ist.",
  },
  {
    date: "2026-12-29", feature: "profil", kind: "neu",
    title: "Du entscheidest, ob du auf OMA-Kanälen vorkommst",
    text: "Im Profil unter Einstellungen → Teilen kannst du jetzt erlauben, dass du auf den offiziellen OMA-Kanälen vorkommst, zum Beispiel bei Instagram oder YouTube. Ohne deinen Haken zeigen wir dort weder Namen noch Profilbild oder Clips von dir.",
  },
  {
    date: "2026-12-29", feature: "allgemein", kind: "fix",
    title: "Titelbild von Overwatch 2 ist zurück",
    text: "Das Titelbild von Overwatch 2 wird wieder angezeigt.",
  },
  {
    date: "2026-12-29", feature: "rangliste", kind: "update",
    title: "Wanderpokale als Figuren aus Kristall",
    text: "Die Wanderpokale sehen ganz neu aus: Jeder ist jetzt eine eigene Figur aus Kristall, vom Pixelkönig mit Krone bis zum Schachspringer. Du siehst sie in der Pokalvitrine, bei Events, neben Namen, auf Teilen-Bildern und im Wallpaper-Studio.",
    details:
      "- **Kristall:** Wanderpokale leuchten, solange sie jemand hält. Gibst du einen ab, erlischt er in deinem Trophäenregal.\n" +
      "- **Gold:** Turnier- und Saisonsiege bekommen Pokale aus Gold, die für immer bleiben. Saisonsiege erkennst du am Lorbeer.",
  },
  {
    date: "2026-12-29", feature: "profil", kind: "update",
    title: "Profil ohne doppelte Kacheln",
    text: "Dein Profil ist aufgeräumter: Die vier Kacheln für Münzen, Quests, Shop und Einstellungen sind weg. Zu den Münzen kommst du oben in der Kopfzeile, zu den Quests über die Übersicht, zum Shop über Games und zu den Einstellungen über den Reiter im Profil.",
  },
  {
    date: "2026-12-29", feature: "profil", kind: "neu",
    title: "Trophäenregal für deine Siege", highlight: true, image: "/funktionen/pokale.webp",
    text: "Im Profil gibt es unter „Erfolge“ jetzt ein Trophäenregal. Turniersiege und Saisonsiege bleiben dort für immer stehen, und jede Spielart hat ihren eigenen Pokal.",
    details:
      "- **Für immer:** Jeder Turniersieg und jeder Gesamtsieg einer Reihe bekommt einen Pokal, auch rückwirkend. Einzelne Termine einer Reihe, Spieleabende und Trainings zählen hier nicht.\n" +
      "- **Wanderpokale:** Auch Pokale, die du abgeben musstest, bleiben im Regal, mit der Zeit, die du sie gehalten hast.\n" +
      "- **Antippen:** zeigt die Geschichte zum Pokal und das nächste Event, bei dem du ihn verteidigen oder zurückholen kannst.\n" +
      "- **Platzierungen:** Statt Durchschnitt und Quote stehen dort jetzt deine Medaillen und gewonnenen Abstimmungen.",
  },
  {
    date: "2026-12-29", feature: "eventreihen", kind: "update",
    title: "All-Time-Tabelle ist übersichtlicher",
    text: "Die All-Time-Tabelle einer Eventreihe ist übersichtlicher: Gewonnene Umfragen stehen als „(Umfrage-Siege)“ da, interne Zähler zu den Umfragen sind ausgeblendet.",
  },
  {
    date: "2026-12-29", feature: "eventreihen", kind: "fix",
    title: "Event-Siege zählen in allen Saisons",
    text: "Die All-Time-Tabelle einer Eventreihe zählt gewonnene Termine jetzt in allen Saisons unter „Event-Siege“, auch wenn die Spalte früher anders hieß.",
  },
  {
    date: "2026-12-29", feature: "events-verwalten", kind: "update",
    title: "Abgeschlossene Saisons direkt öffnen",
    text: "Beim Verwalten einer Eventreihe siehst du jetzt auch ihre abgeschlossenen Saisons mit Sieger und kannst sie direkt öffnen.",
  },
  {
    date: "2026-12-29", feature: "eventreihen", kind: "update",
    title: "Nur noch Tabellenpunkte bei festem Spiel",
    text: "Bei Reihen mit festem Spiel gibt es nur noch eine Punktart: Tabellenpunkte. Gewonnene Termine stehen in der neuen Spalte „Event-Siege“.",
    details: "- Den Termin gewinnt, wer die meisten Stat-Punkte holt. Ist eine Statistik mit 🏆 markiert, entscheidet stattdessen sie.\n- Punkte für den Sieg gibt es über den 1. Platz.\n- Punkte je gespieltem Match und Multiplikatoren zählen jetzt auch in der Reihentabelle.\n- Abgeschlossene Termine behalten Sieger und Punkte.\n- Bei Reihen mit wechselnden Spielen bleibt alles, wie es war.",
  },
  {
    date: "2026-12-29", feature: "eventreihen", kind: "update",
    title: "Tabelle auf einen Blick",
    text: "Die Tabelle einer Eventreihe zeigt jetzt auf einen Blick Teilnahmen, Event-Siege und Tabellenpunkte. Die Vollständige Tabelle steht am PC jetzt unter den Events und nutzt die ganze Seitenbreite, damit du alle Statistiken gut lesen kannst. Bei den Events siehst du die nächsten drei.",
  },
  {
    date: "2026-12-29", feature: "omageddon", kind: "neu",
    title: "Drei neue Orte für Geschichten",
    text: "Geschichten in OMAgeddon können jetzt an drei neuen Orten spielen: im LAN-Keller, auf dem Bolzplatz und in Kleinholz’ Schreinerei. Dazu kommen vier neue Gegner.",
    details: "- **LAN-Keller:** Ab und zu fällt der Strom aus. Dann siehst du nur noch, was direkt um dich herum ist.\n- **Bolzplatz:** Schubs den riesigen Ball an, er überrollt Gegner. Für Tore gibt es im Lauf ein paar Münzen.\n- **Schreinerei:** Förderbänder schieben dich und die Gegner zur Seite.\n- **Kabelsalat:** Zwei Stecker mit einem Kabel dazwischen, das unter Strom steht.\n- **Offenes Mikro:** Bellt laut. Lauf durch die Lücke im Schallring.\n- **Camper:** Nur zu treffen, wenn er aus seinem Zelt schaut.\n- **Update:** Besiege es, bevor der Balken voll ist, sonst werden die Gegner in seiner Nähe stärker.\n\nIm Endlos-Modus und im Wochenlauf kommen sie nicht vor.",
  },
  {
    date: "2026-12-29", feature: "omageddon", kind: "update",
    title: "Teppich mit OMA-Logo in Omas Wohnzimmer",
    text: "In Omas Wohnzimmer liegt in OMAgeddon jetzt ein Teppich mit unserem gestickten OMA-Logo, und auch die anderen Teppiche sind gestickt. Du triffst sie im Endlos-Modus.",
  },
  {
    date: "2026-12-29", feature: "eventreihen", kind: "fix",
    title: "Richtiger Saisonbonus beim Abschluss",
    text: "Beim Abschluss einer Saison zeigt die Übersicht jetzt den Saisonbonus, der wirklich ausgezahlt wird. Bisher standen dort teils falsche Münzen und Rang-Punkte.",
  },
  {
    date: "2026-12-29", feature: "eventreihen", kind: "update",
    title: "Belohnung für Umfragesieger einstellbar",
    text: "Bei Turnier-Reihen lässt sich jetzt einstellen, ob Umfragesieger neben den Tabellenpunkten auch Münzen und Rang-Punkte bekommen. Bereits abgeschlossene Termine bleiben, wie sie sind.",
  },
  {
    date: "2026-12-29", feature: "profil", kind: "update",
    title: "Keine 3D-Pokale mehr im Profil",
    text: "Die drehbaren 3D-Pokale im Profil gibt es nicht mehr. Deine Wanderpokale stehen weiter unter „Erfolge“, und wenn ihr einen Pokal zusammen haltet, siehst du dort auch die anderen.",
  },
  {
    date: "2026-12-29",
    feature: "omageddon",
    kind: "update",
    title: "Kodex und Sammlung im neuen Look",
    text: "Kodex und Sammlung in OMAgeddon sehen jetzt aus wie der Rest des Spiels. Gegner und Ausrüstung stehen groß im Scheinwerferlicht, und deine Freischaltungen stehen auf beleuchteten Regalen.",
    details:
      "- **Kodex:** Werte und Seltenheiten stehen auf leuchtenden Karten, Endgegner hängen als Fahndungsbild aus. Neues steht vorn. Am Handy blätterst du mit einem Wisch zur Seite.\n" +
      "- **Sammlung:** Was dir fehlt, steht als Schatten an seinem Platz. Tipp ihn an, um die Aufgabe zu sehen und ihn als Ziel anzuheften. Dein nächstes Ziel steht groß daneben, und Neues bekommt einen eigenen Auftritt.\n" +
      "- **Wechsel:** Vom Startbildschirm aus springst du oben direkt zwischen Kodex und Sammlung hin und her.",
  },
  {
    date: "2026-12-29", feature: "eventreihen", kind: "neu",
    title: "OMA Blocks bei der Spielwahl",
    text: "Bei der Spielwahl könnt ihr jetzt auch für OMA Blocks stimmen. Gewinnt es, ist das Blocks-Turnier gleich angelegt.",
    details:
      "- Steht OMA Blocks nicht von selbst zur Wahl, kannst du es wie jedes andere Spiel vorschlagen.\n" +
      "- Es muss zu den Genres des Termins passen. OMA Blocks zählt zu Arcade.\n" +
      "- Bei Terminen mit Teams steht es nicht zur Wahl.",
  },
  {
    date: "2026-12-29", feature: "gameswipe", kind: "neu",
    title: "OMA Blocks und OMAgeddon in der Spieleliste",
    text: "OMA Blocks und OMAgeddon stehen jetzt in der Spieleliste. Du kannst sie bewerten, „Am Start“ sagen und direkt von ihrer Seite losspielen.",
  },
  {
    date: "2026-12-29", feature: "blocks", kind: "update",
    title: "Versus und Turniere im Look des Spiels",
    text: "Die Versus-Seite und die Turniere von OMA Blocks sehen jetzt aus wie das Spiel selbst. Du siehst sofort, wer auf dich wartet, und im Turnier, wie es für dich steht.",
    details:
      "- **Versus:** Offene Räume zeigen ihre acht Plätze. Den Raumcode tippst oder fügst du an einer Stelle ein und wählst dann „Beitreten“ oder „Zuschauen“.\n" +
      "- Ist niemand da, eröffnest du einen Raum oder spielst solange solo.\n" +
      "- **Turnier:** Ganz oben steht dein Platz und was dir fürs Finale fehlt. Eine Leiste zeigt, ob Vorrunde oder Finale läuft.\n" +
      "- Im Warteraum läuft der Countdown groß, und du siehst, wer noch fehlt.\n" +
      "- Nach jeder Runde zeigen die Tabellen, wie viele Punkte dazukamen und wer gestiegen oder gefallen ist.\n" +
      "- Am Ende gibt es eine Siegerehrung mit Treppchen und Konfetti, auch auf der Event-Seite.",
  },
  {
    date: "2026-12-28", feature: "blocks", kind: "neu",
    title: "Bei Versus zuschauen",
    text: "Bei OMA Blocks Versus kannst du jetzt zuschauen. Du siehst alle Felder groß nebeneinander und kannst jederzeit einsteigen, auch mitten in der Runde.",
    details:
      "- „Zuschauen“ findest du bei den offenen Räumen. In private Räume kommst du mit dem Code.\n" +
      "- Tipp ein Feld an, um es groß zu sehen. Bist du selbst raus, siehst du automatisch die Felder der anderen.\n" +
      "- Im Raum wechselst du mit „Mitspielen“ und „Nur zuschauen“. Alle sehen, wer zuschaut.\n" +
      "- Bei Blocks-Turnieren kannst du den Gruppen und dem Finale zuschauen, auch wenn du nicht mitspielst.\n" +
      "- Für Streams gibt es eine eigene Ansicht ohne Knöpfe. Den Link für OBS kopierst du auf der Versus-Seite.",
  },
  {
    date: "2026-12-28", feature: "blocks", kind: "update",
    title: "Neuer Look und Start mit einem Tipp",
    text: "OMA Blocks sieht ganz neu aus und startet mit einem Tipp auf „Spielen“ direkt. Während der Runde siehst du, wen du als Nächstes überholst, und danach, wie weit es bis zum nächsten Platz ist.",
    details:
      "- Glänzende Steine, volle Linien zerspringen, und jedes Level hat eine eigene Hintergrundfarbe.\n" +
      "- Am Handy ist das Spielfeld größer, und die Knöpfe liegen näher am Daumen.\n" +
      "- Alles ist auf Deutsch beschriftet, zum Beispiel „Halten“ und „Fallen lassen“.\n" +
      "- In der Pause stellst du die Lautstärke direkt ein. „Aufgeben“ fragt vorher nach.\n" +
      "- Die Einstellungen haben jetzt vier Reiter. Am Handy probierst du das Wischen dort gleich aus.\n" +
      "- **Versus:** Im Raum siehst du alle Plätze und wer bereit ist. Sind alle bereit, startet die Runde von selbst. Danach gibt es ein Siegerpodest mit „Nochmal“.",
  },
  {
    date: "2026-12-28", feature: "blocks", kind: "fix",
    title: "Kein Sofortstart nach den Einstellungen",
    text: "Schließt du in OMA Blocks die Einstellungen, läuft das Spiel nicht mehr sofort los. Es bleibt in der Pause und geht erst nach 3, 2, 1 weiter. In der Pause gibt es auch keinen Link mehr, der deine Runde ohne Wertung beendet.",
  },
  {
    date: "2026-12-28", feature: "allgemein", kind: "fix",
    title: "Zurück-Taste funktioniert beim ersten Druck",
    text: "Die Zurück-Taste führt jetzt mit einem Druck zur vorigen Seite. Bisher passierte beim ersten Druck oft nichts.",
    details:
      "- In OMAgeddon und OMA Blocks (solo) pausiert „Zurück“ erst einmal das Spiel.\n" +
      "- Hast du Änderungen an einem Event noch nicht gespeichert, kommt zuerst ein Hinweis.",
  },
  {
    date: "2026-12-28", feature: "gameswipe", kind: "update",
    title: "Alle Spiele als Bilderwand",
    text: "„Alle Spiele“ ist jetzt eine Bilderwand: Auf jeder Karte siehst du, wer am Start ist, für wie viele das Spiel ist und was es kostet. Deine Wahl triffst du direkt auf der Karte.",
    details:
      "- Suche und Schnellfilter bleiben beim Scrollen stehen. Neu sind „Am Start“, „Wunschliste“ und „Noch offen“.\n" +
      "- Filter und Sortierung bleiben erhalten, wenn du ein Spiel öffnest und zurückgehst, auch mit der Zurück-Taste. Du kannst den Link auch teilen.\n" +
      "- Neue Sortierungen: „Meiste am Start“ und „Günstigste zuerst“.\n" +
      "- Spiele mit „Nicht meins“ sind ausgeblendet. Am Ende der Liste holst du sie zurück.\n" +
      "- „Zufall“ schlägt dir ein Spiel aus deinen Treffern vor.\n" +
      "- „Spiel hinzufügen“ steht am PC oben und am Handy am Ende der Liste.",
  },
  {
    date: "2026-12-28", feature: "gameswipe", kind: "update",
    title: "Neue Spieleseite mit großem Bild",
    text: "Die Seite eines Spiels ist neu: großes Bild, deine Wahl gleich oben und darunter, wer mit dir spielen würde. Vieles, was früher weit unten stand, siehst du jetzt sofort.",
    details:
      "- Du kannst durch Bilder aus dem Spiel blättern und sie groß ansehen.\n" +
      "- Tippe bei „Wer spielt mit?“ Gesichter an und finde mit ihnen ein Spiel. Zu den Profilen kommst du über „Alle“.\n" +
      "- Bei Angeboten steht dabei, wie viel du sparst. Mit „Würde ich holen“ sagen wir dir beim nächsten Angebot Bescheid.\n" +
      "- Am Ende findest du ähnliche Spiele, und oben kannst du das Spiel teilen.\n" +
      "- Fehlende Angaben, Korrekturen, Empfehlungen und Event-Ideen stecken gesammelt unter „Mithelfen“.",
  },
  {
    date: "2026-12-28", feature: "gameswipe", kind: "update",
    title: "„Was zocken wir?“ findet euren Favoriten",
    text: "„Was zocken wir?“ ist neu: Tippe einfach die Gesichter deiner Runde an, und du bekommst einen klaren Favoriten samt Begründung und die weiteren passenden Spiele.",
    details:
      "- Wer gerade online ist, steht vorn, danach die Leute mit den meisten Matches. Dein Team oder die letzte Runde holst du mit einem Tipp dazu.\n" +
      "- Bei jedem Spiel siehst du, wer es hat, wem es fehlt und wer es holen will. Fehlt es jemandem, stehen Preis und Rabatt gleich dabei.\n" +
      "- Du kannst nach kurzen Runden, kostenlosen Spielen und Genre filtern.\n" +
      "- „Zufall“ mischt die Karten und zieht ein Spiel. Über „Runde planen“ legst du direkt ein Event an.\n" +
      "- Mit „Teilen“ schickst du einen Link, der genau diese Runde öffnet.\n" +
      "- Mit „Nicht meins“ weggewischte Spiele können nach unten rutschen. Von wem das kommt, zeigen wir nicht.",
  },
  {
    date: "2026-12-28", feature: "gameswipe", kind: "update",
    title: "Spielbild füllt die ganze Karte",
    text: "GameSwipe sieht neu aus: Das Spielbild füllt die ganze Karte, und du siehst sofort, wer schon am Start ist. Die Knöpfe gibt es jetzt auch am Handy, und ein kurzer, schneller Wisch reicht.",
    details:
      "- Beim Ziehen färbt sich die ganze Karte, bis klar ist, was du wählst.\n" +
      "- Auf der Rückseite stehen Beschreibung, große Bilder und nur die Angaben, die bekannt sind.\n" +
      "- Themen und Angebote stecken zusammen unter „Stapel“. Ein Balken zeigt, wie viele Karten dir bis zu den 10 Münzen fehlen.\n" +
      "- Am PC stehen links die Stapel und rechts deine Matches und die zuletzt gewischten Spiele.\n" +
      "- Bei einem Match siehst du das Spielbild und eure Gesichter. Ist der Stapel leer, bekommst du eine kleine Bilanz.",
  },
  {
    date: "2026-12-28", feature: "gameswipe", kind: "fix",
    title: "Keine überlappenden Knöpfe im Querformat",
    text: "Hältst du das Handy quer, überlappen sich bei GameSwipe keine Knöpfe mehr, und die Karte ist ganz zu sehen.",
  },
  {
    date: "2026-12-28", feature: "gameserver", kind: "update",
    title: "Große Karten mit freien Plätzen",
    text: "Die Gameserver haben große Karten mit Titelbild und freien Plätzen. Hast du Zugang, tippst du auf „Beitreten“ und siehst Adresse und Passwort. Sonst fragst du über „Zugang anfragen“ an. Darunter siehst du, wie viele Zusagen den nächsten Servern noch fehlen.",
  },
  {
    date: "2026-12-28", feature: "shop", kind: "update",
    title: "Münzen und Glücksrad ganz oben",
    text: "Im Shop stehen deine Münzen groß oben, direkt darunter das Glücksrad. Es klappt erst zum Drehen auf, und dein Gewinn ist sofort im Shop verfügbar. Am Handy schwebt die Vorschau unten im Bild, sobald du einen Artikel antippst.",
  },
  {
    date: "2026-12-28", feature: "gameswipe", kind: "update",
    title: "Alle Filter hinter einem Knopf",
    text: "In der Spieleliste von GameSwipe liegen alle Filter hinter einem Knopf, und du siehst die Spiele viel früher. Gesetzte Filter stehen unter der Suche und verschwinden mit einem Tipp. „Wischen“ und „Was zocken wir?“ findest du jetzt oben.",
  },
  {
    date: "2026-12-28", feature: "blocks", kind: "update",
    title: "Solo und Versus nebeneinander",
    text: "Die Blocks-Seite ist aufgeräumt: Solo und Versus stehen oben nebeneinander, mit deinem Monatsstand und offenen Räumen. Die Rangliste hat ein Siegertreppchen. Belohnungen, Monatsziele, frühere Sieger und Steuerung klappst du darunter auf.",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "update",
    title: "Direkt zum Startbildschirm",
    text: "OMAgeddon öffnet jetzt gleich den Startbildschirm, ohne Seite davor. Rangliste, Community-Ziel und die Geschichten aus der Community findest du dort unten neben dem Kodex. Über das Fragezeichen oben siehst du die Steuerung.",
  },
  {
    date: "2026-12-28", feature: "allgemein", kind: "update",
    title: "Neue Games-Übersicht mit deinem Stand",
    text: "Die Games-Übersicht ist neu: Du siehst bei jedem Spiel deinen Stand und startest mit einem Tipp. Wartet ein angefangener OMAgeddon-Lauf, steht dort „Weiterspielen“. „Heute für dich“ zeigt, wo du noch Münzen holen kannst, und am Handy passen alle Reiter nebeneinander.",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "update",
    title: "Deine Punkte auf Omas Kassenbon",
    text: "Der Endbildschirm von OMAgeddon hat ein neues Gesicht: Deine Punkte stehen auf Omas Kassenbon, und was du freigeschaltet hast, liegt als bunte Karten daneben.",
    details: "- Dahinter siehst du den Raum, in dem dein Lauf zu Ende ging. Neben deiner Figur liegt der besiegte Endgegner, oder es steht der Gegner da, der den letzten Treffer hatte.\n- Ein Balken zeigt, wie nah du an deinem Bestwert warst. Bei einem neuen Bestwert gibt es einen Stempel.\n- Du siehst deinen Weg durch alle Wellen und wie viel der Lauf für dein nächstes Ziel gebracht hat.\n- Hast du eine neue Stufe oder Kampagne freigeschaltet, startest du sie direkt über den großen Knopf.\n- „Schaden“, „Ausrüstung“ und „Wie war’s?“ öffnest du unten über die Kacheln. Dadurch musst du viel weniger scrollen.",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "update",
    title: "Neuer Startbildschirm mit großer Figur",
    text: "OMAgeddon hat einen neuen Startbildschirm: Deine Figur steht groß im Licht, und einen angefangenen Lauf setzt du mit einem Tipp fort. Startest du neu, fragt dich das Spiel vorher, damit kein Lauf aus Versehen verloren geht.",
    details: "- **Goldene Haken:** Du siehst, mit welchen Startwaffen und auf welchen Stufen du schon gewonnen hast\n- **Nächstes Ziel:** Ein Balken zeigt, wie weit deine nächste Freischaltung ist\n- **Figuren:** Stärken und Schwächen stehen als Symbole unter dem Namen",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "update",
    title: "Große, farbige Karten am Küchentisch",
    text: "Der Küchentisch in OMAgeddon hat jetzt große, farbige Karten: Waffen sind grün, Alltagsstücke graublau, Sonntagsstücke blau und Erbstücke lila mit goldenem Rand. Am Handy passt außerdem mehr auf einen Blick.",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "update",
    title: "Pause wird zur Kaffeepause",
    text: "Die Pause in OMAgeddon ist jetzt eine Kaffeepause: Du siehst sofort, wie dein Lauf steht, und „Weiterspielen“ ist der größte Knopf.",
    details: "- **Dein Lauf:** Welle, übrige Zeit, Punkte und besiegte Gegner auf einen Blick\n- **Ausrüstung:** Waffen, Gegenstände, Sets und Werte öffnest du über die Kachel\n- **Ton:** Geräusche und Musik schaltest du mit dem Lautsprecher einzeln stumm und holst sie genauso laut zurück\n- **Lauf aufgeben:** Vorher siehst du, mit wie vielen Punkten er gewertet wird",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "update",
    title: "Levelaufstieg wird richtig gefeiert",
    text: "Ein neues Level in OMAgeddon wird jetzt richtig gefeiert: mit großen, bunten Karten für Angriff, Schutz und Nutzen. Deine Waffen, Gegenstände und Werte findest du dort unter „Ausrüstung“.",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "update",
    title: "Werte vorher und nachher beim Levelaufstieg",
    text: "Beim Levelaufstieg in OMAgeddon siehst du jetzt deinen Wert vorher und nachher und was dir eine Verbesserung wirklich bringt. Passt nichts, holst du dir für ein paar Münzen eine andere Auswahl.",
    details: "- **Symbole und Farben:** Angriff, Schutz und Nutzen erkennst du auf einen Blick, auch am Küchentisch und in der Pause\n- **Ausrüstung:** Deine Waffen, Gegenstände und Werte kannst du bei der Wahl nachsehen\n- **Kein Versehen mehr:** Hast du mehrere Level auf einmal, nehmen neue Karten erst nach einem kurzen Moment etwas an\n- **Angefangene Läufe:** Läufe von vor dieser Änderung lassen sich nicht fortsetzen",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "update",
    title: "Nächstes Ziel in der Sammlung anheften",
    text: "In der Sammlung von OMAgeddon heftest du jetzt an, was du als Nächstes freischalten willst. Dein Ziel siehst du dann auf dem Startbildschirm und nach jedem Lauf.",
    details: "- **Übersichtlicher:** Was du fast geschafft hast, steht oben, Freigeschaltetes darunter als Bilder\n- **Gleich ausprobieren:** Tipp eine freigeschaltete Figur oder Waffe an, um damit zu spielen. Gegenstände öffnen den Kodex",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "update",
    title: "Ausrüstung im Kodex nachschlagen",
    text: "Der Kodex in OMAgeddon hat einen neuen Teil: Unter „Ausrüstung“ stehen alle Waffen, Gegenstände und Sets. Außerdem findest du jetzt alles in einer Bilderübersicht, statt durch lange Listen zu scrollen.",
    details: "- **Steckbrief:** Bei Gegnern siehst du Leben, Tempo und Schaden im Vergleich und wo sie vorkommen\n- **Neues zuerst:** Neue Einträge stehen ganz oben\n- **Endgegner:** Sie haben eine eigene Gruppe",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "update",
    title: "Woher deine Punkte kommen",
    text: "Nach einem Lauf in OMAgeddon siehst du jetzt, woher deine Punkte kommen und wie viel bis zu deinem Bestwert fehlt. Siege werden mit Konfetti gefeiert.",
    details: "- **Übersichtlicher:** Am PC und im Querformat stehen Ergebnis und Auswertung nebeneinander\n- **Ausrüstung:** Waffen, Gegenstände, Sets und Werte des Laufs klappst du zum Nachsehen auf\n- **Rückmeldung:** Den Bogen öffnest du jetzt über „Wie war’s?“",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "update",
    title: "Ausrüstung und Werte in der Pause ansehen",
    text: "In der Pause von OMAgeddon siehst du jetzt deine Waffen, Gegenstände, Sets und Werte. Dort stellst du auch ein, ob alle Schadenszahlen erscheinen, nur Volltreffer oder gar keine.",
    details: "- **Im Spiel:** Leben, Level und Münzen stehen auf einer dunklen Fläche und sind besser zu lesen\n- **Nach dem Lauf:** Neue Freischaltungen stehen direkt unter deinen Punkten, die Schadensliste klappst du bei Bedarf auf",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "update",
    title: "Wochenlauf neben Kampagne und Endlos",
    text: "Der Startbildschirm von OMAgeddon ist übersichtlicher: Den Wochenlauf wählst du jetzt oben neben Kampagne und Endlos, und am PC passt alles ohne Scrollen ins Bild.",
    details: "- **Wochenlauf:** Du siehst vor dem Start, mit welcher Figur und Waffe diese Woche alle spielen\n- **Ton:** Geräusche und Musik stellst du über das Lautsprecher-Symbol schon vor dem Lauf ein\n- **Rangliste:** Bei „Endlos“ kommst du direkt zur Rangliste\n- **Geschichte, Kodex und Sammlung:** Stehen jetzt nebeneinander unter dem Startknopf",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "update",
    title: "Klarere Aufgaben bei Freischaltungen",
    text: "Bei den Freischaltungen in OMAgeddon steht jetzt klarer, was als Sieg mit einer Startwaffe zählt: gewonnene Kampagnen, nicht der Endlos-Modus. An den Bedingungen selbst ändert sich nichts.",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "update",
    title: "Münzen und „Neu auftischen“ immer im Blick",
    text: "Am Küchentisch in OMAgeddon siehst du deine Münzen und „Neu auftischen“ jetzt immer, unten neben „Welle starten“. Am PC passt der ganze Tisch ohne Scrollen ins Bild, am Handy ist er deutlich kompakter.",
    details: "- **Am PC und im Querformat:** Waffen, Gegenstände, Sets und Werte liegen rechts neben dem Tisch\n- **Am Handy im Hochformat:** Deine Waffen stehen in einer Reihe, Gegenstände und Werte klappst du bei Bedarf auf\n- **Kleine Handys:** Für deine Waffen musst du manchmal noch ein Stück scrollen",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "neu",
    title: "Geschichten zu unseren Events",
    text: "Geschichten in OMAgeddon können jetzt von einem unserer Events erzählen. Auf der Event-Seite steht dann „Diese Geschichte spielen“, und die Geschichte führt dich zurück zum Event.",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "update",
    title: "Mehr Leben an allen Orten",
    text: "In OMAgeddon sind jetzt alle Orte lebendiger, nicht mehr nur der Reisebus.",
    details: "- **Raststätte:** Autos fahren vorbei, die Neonreklame flackert und der Kaffee dampft\n- **Kurpark:** Tauben fliegen auf, wenn du kommst, dazu Blätter und Glühwürmchen\n- **Verkaufssaal:** Scheinwerfer, Lauflicht und rieselndes Konfetti\n- **Im Endlos-Modus:** Auch Wohnzimmer, Küche, Garten und Keller bewegen sich, vom Kaminfeuer bis zum wippenden Gras\n\nAuf schwächeren Geräten lässt das Spiel einen Teil davon weg. An den Regeln ändert sich nichts.",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "neu",
    title: "Geschichten: Kampagnen aus der Community", highlight: true,
    text: "In OMAgeddon gibt es den neuen Bereich „Geschichten“. Dort erscheinen nach und nach eigene Kampagnen aus unserer Community, mit neuen Gesprächen, Orten und Gegnern.",
    details: "- **Spielen:** Geschichten öffnen sich nach deinem ersten Sieg in „Old Masters Origins“\n- **Länge:** Kurze haben 5 Wellen, lange 10\n- **Wertung:** Jede Geschichte hat eigene Stufen und deinen eigenen Bestwert. Münzen, Rangliste, Community-Ziele und Freischaltungen gibt es dort nicht",
  },
  {
    date: "2026-12-28", feature: "uebersicht", kind: "neu",
    title: "Erste Schritte für Neue",
    text: "Neu bei OMA? Auf der Übersicht zeigen dir jetzt vier „Erste Schritte“ den Weg bis zu deinem ersten Event. Was du geschafft hast, hakt sich von selbst ab.",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "update",
    title: "Mehr los im Reisebus, RABATTO schlägt härter zu",
    text: "In OMAgeddon ist im Reisebus mehr los, Geschenke explodieren heftiger, und RABATTO schlägt deutlich härter zu.",
    details: "- **Reisebus:** Draußen ziehen Landschaft, Laternen und Autos vorbei, drinnen rollt allerlei über den Boden\n- **Geschenke:** Sie springen schon aus etwas größerer Entfernung auf, der Knall reicht weiter und zündet andere Geschenke in der Nähe\n- **RABATTO:** Seine Treffer kosten etwa doppelt so viel Leben, das Kleingedruckte noch mehr. Dort stehen jetzt neue Sprüche\n- **Bratpfanne:** Du schaltest sie jetzt mit insgesamt 5.000 besiegten Gegnern frei",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "update",
    title: "Neustart für alle mit „Old Masters Origins“",
    text: "OMAgeddon beginnt für alle von vorn: Ihr startet mit der Altmeisterin in „Old Masters Origins“ auf Stufe 1. Mit dem ersten Sieg öffnen sich Stufe 2, Erle, der Endlos-Modus und der Wochenlauf.",
    details: "Dafür setzen wir Fortschritte, Freischaltungen und Bestwerte aller Mitglieder einmal zurück. Deine Münzen behältst du. Neu ist auch: Die Heizdecke gibt es für einen Sieg auf Stufe 4 und den Gartenzwerg für einen Sieg auf Stufe 5.",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "update",
    title: "Waffen leichter verschmelzen und verkaufen",
    text: "Waffen verschmelzen und verkaufen ist in OMAgeddon jetzt viel leichter: Hast du zwei gleiche, reicht ein Tipp auf den goldenen Knopf neben „Welle starten“.",
    details: "Deine Waffen sind größer zu sehen. Tippst du eine an, zeigt eine Karte ihre Werte und was du beim Verkaufen bekommst. Sind alle Plätze belegt, führt dich „Platz schaffen“ direkt zu deinen Waffen.",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "update",
    title: "Mini-Oma heißt jetzt Altmeisterin",
    text: "Mini-Oma hat in OMAgeddon einen neuen Namen: Sie ist jetzt die Altmeisterin. Ihre Freunde sagen weiter Oma. Woher der Name kommt, erfährst du am Ende von „Old Masters Origins“.",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "update",
    title: "Schneller mit dem Controller",
    text: "Mit dem Controller geht OMAgeddon jetzt schneller: Nächste Welle, neu auftischen, Gespräche weiterschalten oder überspringen und noch mal spielen haben eigene Tasten.",
    details: "Ist ein Controller verbunden, steht die passende Taste direkt auf dem Knopf. Der ausgewählte Knopf ist besser zu erkennen, und mit dem rechten Stick scrollst du durch lange Seiten wie den Kodex.",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "update",
    title: "Gespräche in jedem Lauf",
    text: "Die Gespräche in den Kampagnen von OMAgeddon siehst du jetzt in jedem Lauf, nicht nur beim ersten Mal. Überspringen kannst du sie weiterhin.",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "neu",
    title: "Kodex zu Gegnern, Figuren und Regeln",
    text: "OMAgeddon hat jetzt einen Kodex: Er stellt dir Gegner, Figuren und die wichtigsten Regeln vor, sobald du sie kennengelernt hast. Wer ihn schreibt, ist noch ein Geheimnis.",
    details: "- Du öffnest ihn auf dem Startbildschirm oder in der Pause\n- Bei jedem Gegner steht, was gegen ihn hilft und wie oft du ihn besiegt hast. Gezählt wird ab jetzt\n- Nach einem Lauf siehst du, was neu dazugekommen ist\n- In der Kampagne „Old Masters Origins“ sitzen am Küchentisch nur noch Oma, Erle, Kleinholz und Siltstorm",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "update",
    title: "„Kaffeefahrt“ heißt jetzt „Old Masters Origins“",
    text: "Die Kampagne „Kaffeefahrt“ in OMAgeddon heißt jetzt „Old Masters Origins“ und dauert länger. Endgegner halten deutlich mehr aus, und schon Stufe 1 fordert dich mehr.",
    details: "- Erle, Kleinholz und Siltstorm sitzen und stehen während der Wellen mit im Raum, passend zur Geschichte\n- Der Hirsch im Kurpark ist neu gezeichnet und steht jetzt in voller Größe auf der Wiese\n- Die Geschichte erzählt jetzt richtig, wie es war: Die Old Masters zocken zusammen, KleinstormTV streamt auf Twitch\n- Die Wellen und die Kämpfe gegen Endgegner dauern länger\n- Auf großen Bildschirmen ist der Hinweis zu Beginn einer Welle größer\n- Ein Lauf, den du vor diesem Update unterbrochen hast, lässt sich nicht mehr fortsetzen",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "update",
    title: "Mehr Belohnung für besiegte Endgegner",
    text: "Endgegner in OMAgeddon zu besiegen lohnt sich jetzt richtig: Du bekommst 30 Münzen, Extra-Punkte und am Küchentisch ein Geschenk. Und du hast kurz Zeit zum Feiern, bevor es weitergeht.",
    details: "- Ist der Endgegner besiegt, verschwinden alle anderen Gegner, und alle Münzen fliegen von selbst zu dir\n- Das Geschenk ist gratis und mindestens ein Sonntagsstück\n- Überstehst du nur die Zeit, geht es weiter wie bisher, aber ohne Belohnung\n- Ein Lauf, den du vor diesem Update unterbrochen hast, lässt sich nicht mehr fortsetzen",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "neu",
    title: "Erle, Siltstorm und Kleinholz spielbar",
    text: "Erle, Siltstorm und Kleinholz sind jetzt spielbare Figuren in OMAgeddon. Kleinholz übernimmt die Geschütze von Heinz, der dafür in Rente geht.",
    details: "- **Erle** stößt mit seinem Bass Gegner weg. Du bekommst ihn für deinen ersten Sieg in der Kaffeefahrt\n- **Siltstorm** friert Gegner kurz ein, manchmal tut sein Programm aber gar nichts. Du bekommst ihn für Welle 12 im Endlos-Modus\n- **Kleinholz** bekommst du für Siege mit allen sechs Startwaffen. Wer Heinz schon hatte, hat jetzt Kleinholz\n- Bisherige Erfolge zählen mit",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "neu",
    title: "Gemeinsame Ziele schalten Neues frei",
    text: "Special Community-Ziele in OMAgeddon: Schafft ihr zusammen, was dort steht, schaltet ihr für alle etwas Neues frei. Laufende Ziele findest du auf der Übersicht, bei den Events und auf der Seite von OMAgeddon.",
    details: "Jeder gewertete Lauf zählt, im Endlos-Modus, im Wochenlauf und in der Kampagne. Nach dem Lauf siehst du, wie viel du beigetragen hast und wie weit ihr zusammen seid. Startet ein neues Ziel oder habt ihr eins geschafft, bekommst du eine Nachricht.",
  },
  {
    date: "2026-12-28", feature: "blocks", kind: "neu",
    title: "Eigene Community-Ziele für Blocks und OMAgeddon",
    text: "Ab Januar 2027 haben OMA Blocks und OMAgeddon jeden Monat je ein eigenes Community-Ziel. Bei 50, 75 und 100 % bekommen alle Münzen, die mitgemacht haben, zusammen bis zu 100 je Spiel.",
    details: "Das Ziel wechselt jeden Monat und richtet sich danach, wie viel ihr in den Monaten davor geschafft habt. Den Stand siehst du auf der Seite des Spiels.",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "update",
    title: "„Das Haus spielt verrückt“ macht Pause",
    text: "„Das Haus spielt verrückt“ ist als Kampagne vorerst geschlossen. Gegner und Endgegner aus dem Haus triffst du weiter im Endlos-Modus. Der Wochenlauf spielt jetzt auf der Kaffeefahrt.",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "update",
    title: "Kampagne oder Endlos-Modus wählen",
    text: "In OMAgeddon wählst du jetzt zwischen Kampagne und Endlos-Modus. Im Endlos-Modus kommen Orte, Gegner und Endgegner wild durcheinander, und nur er zählt für die Rangliste: eine für den Monat, eine für alle Zeiten.",
    details: "- **Rangliste:** Sie beginnt neu. Ab Januar 2027 gibt es am Monatsende Münzen und Rang-Punkte nach Platzierung, 20 Münzen bekommen alle, die mitgemacht haben\n- **Kampagne:** Sie endet nach zehn Wellen. Deine Bestwerte bleiben für dich sichtbar\n- **Endlos-Modus:** Er ist sofort offen und für alle gleich schwer. Die Gäste am Küchentisch kommen jetzt auch dort vorbei",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "neu",
    title: "Kampagnen erzählen eine Geschichte",
    text: "Die Kampagnen in OMAgeddon erzählen jetzt eine Geschichte: Auf der Kaffeefahrt erlebst du, wie Erle, Kleinholz und Siltstorm wieder zusammenfinden und die Old Masters Allies gründen.",
    details: "Die Figuren reden vor dem Start, an jedem neuen Ort, vor den Endgegnern und nach dem Sieg. Jedes Gespräch lässt sich überspringen und später nachlesen. Die Kaffeefahrt ist jetzt das erste Kapitel und für alle offen.",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "neu",
    title: "100 Münzen für den gewonnenen Wochenlauf",
    text: "Gewinnst du den Wochenlauf in OMAgeddon, bekommst du 100 Münzen, einmal pro Woche. Die Rangliste für den Wochenlauf entfällt dafür.",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "update",
    title: "Alter Fernseher mit Geweih als Endgegner",
    text: "Neuer Endgegner in OMAgeddon: Statt HELFI wartet jetzt ein alter Fernseher mit Geweih auf dich, mit neuer Geschichte.",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "update",
    title: "Überarbeitete Gegner mit neuen Angriffen",
    text: "Die Gegner in OMAgeddon sind überarbeitet: neue Figuren, neue Angriffe und eine Waschmaschine voller Socken. Alle Endgegner bewegen sich jetzt richtig, holen sichtbar aus und schauen dir nach.",
    details: "- **Glitch:** Er springt an eine andere Stelle und schießt erst von dort. Wo es flimmert, taucht er auf\n- **Schnecke:** Ihre Schleimspur bleibt länger liegen\n- **Waschmaschine:** Neu im Haus ab Welle 6. Langsam und zäh, am Ende springen drei Socken heraus\n- **Gratis-Geschenke:** Ein Springteufel kommt heraus und knallt, auch zwischen anderen Gegnern. Ungefähr jedes vierte Mal regnet es stattdessen Münzen\n- **Der Absturz:** Seine Schüsse bleiben kurz in der Luft stehen und fliegen dann alle gleichzeitig weiter",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "update",
    title: "Modernere, natürlichere Musik",
    text: "Die Musik in OMAgeddon klingt jetzt moderner und natürlicher: Gitarre, E-Piano und Marimba statt Akkordeon und Bläsern, dazu neue Melodien. Am Küchentisch läuft Kaffeehaus-Jazz mit Klavier, Bass und Besen.",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "update",
    title: "Karten am Küchentisch zeigen Werte sofort",
    text: "Der Küchentisch in OMAgeddon ist wieder übersichtlich: Auf jeder Karte siehst du sofort, welcher Wert um wie viel steigt oder sinkt. Alles Weitere erscheint, wenn du die Beschreibung antippst.",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "update",
    title: "Gewonnene Läufe führen in den Endlos-Modus",
    text: "Gewonnene OMAgeddon-Läufe stehen im Menü nicht mehr als offener Lauf: Eine eigene Karte lädt dich in den Endlos-Modus ein, und ein Tipp bringt dich direkt weiter.",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "update",
    title: "Countdown in den letzten Sekunden einer Welle",
    text: "In OMAgeddon merkst du jetzt deutlich, wenn eine Welle fast geschafft ist: In den letzten 10 Sekunden tickt eine Uhr, ab 5 zählt eine Glocke mit großen Zahlen herunter.",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "update",
    title: "Eigene Musik für jeden Ort",
    text: "OMAgeddon hat neue Musik: Jeder Ort und jeder Gegenspieler klingt anders, und die Musik reagiert darauf, wie es bei dir läuft.",
    details: "- **Küchentisch:** ein gemütlicher Walzer\n- **Das Haus spielt verrückt:** Swing, in den sich HELFI immer mehr einmischt\n- **Kaffeefahrt:** eine Polka, die von Welle zu Welle schiefer wird\n- **Endgegner:** eigene Stücke für HELFI und RABATTO, die mit jeder Phase wilder werden\n- **In der Welle:** Nach und nach spielen mehr Instrumente mit, in den letzten 10 Sekunden zieht das Tempo an. Wird dein Leben knapp, klingt alles dumpf, und du hörst einen Herzschlag.\n\nIn der Pause läuft die Musik leise weiter. Ihre Lautstärke stellst du im Pausenmenü getrennt von den Geräuschen ein.",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "neu",
    title: "Sets mit Bonus aus drei Gegenständen",
    text: "In OMAgeddon gibt es jetzt Sets: Je drei Gegenstände gehören zusammen. Mit zwei davon bekommst du einen Bonus, mit allen dreien eine besondere Wirkung.",
    details: "- **Kaffeepause:** Filterkaffee, Eierlikör, Hühnersuppe\n- **Lesestunde:** Lesebrille, Kreuzworträtsel, Leselupe\n- **Sprechstunde:** Rheumasalbe, Hörgerät, Haftcreme\n- **Spaziergang:** Stützstrümpfe, Rollator, Dicke Strickjacke\n- **Sparstrumpf:** Rentenbescheid, Sparschwein, Kittelschürze\n- **Feierabend:** Sofakissen, Heizdecke, Gartenzwerg\n\nAm Küchentisch steht auf jeder Karte, zu welchem Set ein Gegenstand gehört. Hast du ein Set angefangen, kommen die fehlenden Teile etwas öfter. Zum Ausgleich halten die Gegner in späten Wellen und im Endlos-Modus etwas mehr aus und schlagen etwas härter zu.",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "neu",
    title: "Gast des Tages am Küchentisch",
    text: "In OMAgeddon kommt jetzt Besuch: Nach Welle 3, 6 und 9 sitzt der Gast des Tages mit am Küchentisch und macht dir ein Angebot. Jeder Wochentag hat seinen eigenen Gast.",
    details: "- **Montag, Postbote Günther:** verkauft dir ein Überraschungspaket\n- **Dienstag, Dr. Weber:** gibt dir mehr Leben, dafür machst du weniger Schaden\n- **Mittwoch, Flohmarkt-Rudi:** kauft eine Waffe zum doppelten Verkaufspreis\n- **Donnerstag, Enkelin Mia:** verbessert eine Waffe um eine Stufe\n- **Freitag, Frau Krause:** tauscht einen Gegenstand gegen einen selteneren\n- **Samstag, der Kater:** Das Angebot, auf dem er liegt, kostet ein Drittel weniger\n- **Sonntag, HELFI:** gibt dir Münzen, dafür wird die nächste Welle härter\n- **Wochenlauf:** Dort sitzt die ganze Woche derselbe Gast am Tisch, damit alle dieselben Bedingungen haben",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "update",
    title: "Einkaufen will gut überlegt sein",
    text: "In OMAgeddon musst du am Küchentisch jetzt öfter überlegen: Nach Welle 5 steigen die Preise stärker, und deine Münzen reichen meist nur noch für zwei oder drei der vier Angebote.",
    details: "- **Zum Ausgleich:** Gegner halten in den späten Wellen weniger aus und treffen etwas schwächer, und HELFI und RABATTO haben weniger Leben\n- **Schwierigkeit:** Alle fünf Stufen sollen sich ungefähr so schwer anfühlen wie vorher\n- **Endlos-Modus:** Dort steigen die Preise nur wenig",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "neu",
    title: "Sonntagsstücke und Erbstücke",
    text: "In OMAgeddon gibt es Gegenstände jetzt auch als Sonntagsstück und als Erbstück, mit größeren Vorteilen für mehr Münzen. Außerdem passen die Angebote am Küchentisch besser zu dir.",
    details: "- **Sonntagsstück und Erbstück:** Du erkennst sie am feinen Teller. Nachteile und Wirkung sind wie beim Alltagsstück. Erbstücke gibt es ab Welle 5, und beide kommen mit jeder Welle öfter\n- **Passende Waffen:** Sind deine Plätze voll, bekommst du meistens Waffen, die du verschmelzen kannst. Ab Welle 7 liegt selten eine Waffe der Stufe 3 auf dem Tisch\n- **Endgegner:** Besiegst du einen, bekommst du 30 Münzen, und im nächsten Laden liegt ein Sonntagsstück oder etwas noch Besseres\n- **Neu auftischen:** Es kommen immer andere Gegenstände als gerade eben\n- **Vor der letzten Welle:** Rentenbescheid und Sparschwein werden nicht mehr angeboten, weil sie dann nichts mehr bringen",
  },
  {
    date: "2026-12-28", feature: "omageddon", kind: "update",
    title: "Einkaufen in Omas Küche",
    text: "Der Küchentisch in OMAgeddon ist jetzt wirklich einer: Zwischen den Wellen sitzt du mit dem Kaffeekränzchen in Omas Küche, und auf dem gedeckten Tisch stehen vier Angebote.",
    details: "- **Kaffeekränzchen:** Am Tisch sitzen die vier Figuren, mit denen du gerade nicht spielst. Eine davon sagt etwas zu deinem Lauf oder gibt dir einen Tipp für den nächsten Raum\n- **Vorher und nachher:** Bei Gegenständen siehst du schon vor dem Kauf, wie sich deine Werte ändern\n- **Passende Waffen:** Ein grüner Rahmen zeigt, welche Waffe du mit einer von deinen verschmelzen kannst\n- **Zurücklegen:** Einen Kauf kannst du rückgängig machen, bis du neu auftischen lässt oder die nächste Welle startest. Waffen, die du schon verschmolzen oder verkauft hast, lassen sich nicht zurücklegen\n- **Neue Bilder:** Alle Gegenstände sind neu gezeichnet\n- **Gleich geblieben:** Ranglisten und Freischaltungen. Läufe, die du vor dem Update angefangen hast, lassen sich nicht mehr fortsetzen",
  },
  {
    date: "2026-12-27", feature: "omageddon", kind: "update",
    title: "Kurpark mit Beeten, Tauben und Enten",
    text: "Der Kurpark in OMAgeddon ist schöner geworden, mit blühenden Beeten, Hecken, Laternen, Tauben und Enten im Brunnen. Deine Waffen verdecken die Figur außerdem nicht mehr so stark, ihre Reichweite bleibt gleich.",
  },
  {
    date: "2026-12-27", feature: "omageddon", kind: "fix",
    title: "Brunnen im Kurpark hat wieder die richtige Größe",
    text: "Der Brunnen im Kurpark von OMAgeddon ist wieder so groß, wie er sein soll. Vorher war er manchmal winzig, und du bist gegen eine unsichtbare Wand gelaufen.",
  },
  {
    date: "2026-12-27", feature: "omageddon", kind: "neu",
    title: "Kaffeefahrt mit Verkaufsautomat RABATTO",
    text: "Neues Szenario in OMAgeddon: Auf der Kaffeefahrt will der Verkaufsautomat RABATTO Mini-Oma eine Heizdecke andrehen. Du kannst mitfahren, sobald du das Haus auf Stufe 3 gewonnen hast.",
    details: "- **So kommst du hin:** Tippe auf dem Startbildschirm auf „Wechseln“\n- **Vier neue Räume:** Im Reisebus rutscht in den Kurven alles zur Seite, danach geht es in die Raststätte, den Kurpark und den Verkaufssaal\n- **Neue Gegner:** Springende Heizdecken, Rollkoffer, schnappende Geschenke und ein Reiseleiter, der die anderen antreibt\n- **Zwei neue Endgegner:** Der Vollautomat in Welle 5 und RABATTO mit seinem Glücksrad in Welle 10\n- **Belohnung:** Dein erster Sieg schaltet den Gegenstand Heizdecke frei\n- **Eigene Stufen und Ranglisten:** Du fängst dort auf Stufe 1 an, deine Figuren, Waffen und Gegenstände nimmst du mit",
  },
  {
    date: "2026-12-27", feature: "omageddon", kind: "fix",
    title: "Späte Endlos-Wellen laufen flüssiger",
    text: "OMAgeddon läuft in späten Endlos-Wellen auf dem Handy flüssiger und bricht nicht mehr so leicht ab.",
    details: "- **Weniger Geflimmer:** Bei sehr vielen Treffern auf einmal siehst du nur noch einen Teil der Zahlen und Funken. Der Schaden bleibt gleich\n- **Schwächere Geräte:** Ruckelt es länger, schaltet das Spiel von selbst auf einfachere Grafik\n- **Abbrüche:** Fällt die Grafik aus, pausiert das Spiel und du kannst danach weiterspielen\n- **Fortsetzen:** Lange Läufe zeigen beim Wiederherstellen einen Balken, statt die Seite einzufrieren",
  },
  {
    date: "2026-12-27", feature: "omageddon", kind: "update",
    title: "Waffen und Figuren nach und nach freischalten",
    text: "In OMAgeddon schaltest du Waffen, Gegenstände und Figuren jetzt nach und nach frei, statt fast alles nach dem ersten Lauf. Einiges kann deshalb wieder gesperrt sein.",
    details: "- **Dein Fortschritt zählt weiter:** Besiegte Gegner, Münzen, Läufe und Siege gelten auch für die neuen Ziele\n- **Unverändert:** Schwierigkeitsstufen, Bestwerte und Ranglisten\n- **Die Ziele:** Du findest sie auf dem Startbildschirm in der Sammlung",
  },
  {
    date: "2026-12-27", feature: "omageddon", kind: "update",
    title: "Startbildschirm in Omas Wohnzimmer",
    text: "OMAgeddon hat einen neuen Startbildschirm: Deine Figur steht mit ihrer Waffe groß im Wohnzimmer, und deine letzte Auswahl ist beim nächsten Mal schon eingestellt.",
    details: "- **Am Handy:** Figur, Startwaffe und Schwierigkeit wählst du über drei Felder, der Startknopf bleibt immer sichtbar\n- **Wochenlauf:** Du siehst, wie viele Tage er noch läuft\n- **Bald frei:** Zeigt die nächste Freischaltung mit deinem Fortschritt, ein Tipp öffnet die Sammlung",
  },
  {
    date: "2026-12-27", feature: "omageddon", kind: "update",
    title: "Kürzerer Hinweis zur Testversion",
    text: "Der Hinweis zur Testversion auf der OMAgeddon-Seite ist jetzt kürzer. Was sich noch ändern kann, steht weiter hier unter Funktionen.",
  },
  {
    date: "2026-12-27", feature: "omageddon", kind: "update",
    title: "Fairere Figuren, Waffen und Gegner",
    text: "OMAgeddon ist fairer abgestimmt: Das Küchenwunder in Welle 5 ist nicht mehr so übermächtig, und Figuren und Waffen liegen näher beieinander.",
    details: "- **Leichter:** Das Küchenwunder hält weniger aus und schlägt schwächer zu, Toast fliegt etwas länger\n- **Stärker:** Gehstock-Laser, Heinz und Rosi\n- **Schwächer:** Bratpfanne, Eierlikör und Gerdas Volltreffer\n- **Ranglisten:** Alle Ergebnisse bleiben stehen. Läufe, die du vor dem Update angefangen hast, lassen sich nicht mehr fortsetzen",
  },
  {
    date: "2026-12-27", feature: "omageddon", kind: "update",
    title: "Pfeile zeigen, von wo Gegner kommen",
    text: "OMAgeddon ist übersichtlicher: Pfeile am Bildrand zeigen, von wo Gegner kommen, und deine Figur bleibt auch im dichtesten Gedränge zu sehen.",
    details: "- **Handy quer:** Auswahl, Levelaufstieg und alle vier Angebote im Laden passen auf einen Blick\n- **Handy hoch:** Du siehst etwas mehr von der Umgebung\n- **Menü:** Das Pausenmenü gibt es jetzt auch beim Levelaufstieg und im Laden. Mit „Später weiterspielen“ legst du den Lauf zur Seite",
  },
  {
    date: "2026-12-27", feature: "omageddon", kind: "neu",
    title: "Angefangene Läufe gehen nicht verloren",
    text: "Angefangene Läufe in OMAgeddon gehen nicht mehr verloren: Nach dem Neuladen oder Schließen der Seite kannst du im selben Browser weiterspielen.",
    details: "- Der Lauf wartet auf dem Startbildschirm, bis du einen neuen beginnst\n- Konnte ein Ergebnis nicht gesendet werden, kannst du das später nachholen",
  },
  {
    date: "2026-12-27", feature: "omageddon", kind: "fix",
    title: "Lange Endlos-Läufe werden zuverlässig gewertet",
    text: "OMAgeddon wertet jetzt auch sehr lange Endlos-Läufe zuverlässig und pausiert, wenn du in ein anderes Fenster wechselst.",
    details: "- „Lauf aufgeben“ fragt vorher noch einmal nach\n- Die Lautstärke lässt sich im Pausenmenü auch mit den Pfeiltasten einstellen",
  },
  {
    date: "2026-12-27", feature: "omageddon", kind: "neu",
    title: "Fünf Schwierigkeitsstufen",
    text: "OMAgeddon hat jetzt fünf Schwierigkeitsstufen. Du fängst leicht an und schaltest mit jedem Sieg die nächste frei. Höhere Stufen geben mehr Punkte.",
    details: "- Wer schon einmal gewonnen hat, darf gleich bis Stufe 3 spielen\n- Ab Stufe 3 tauchen goldene Anführer auf, sie sind größer und stärker\n- In den Ranglisten steht, auf welcher Stufe ein Lauf gespielt wurde",
  },
  {
    date: "2026-12-27", feature: "omageddon", kind: "neu",
    title: "Wochenlauf: alle mit denselben Bedingungen",
    text: "Neu in OMAgeddon ist der Wochenlauf: Eine Woche lang spielen alle mit derselben Figur und Waffe gegen dieselben Wellen, mit eigener Rangliste.",
  },
  {
    date: "2026-12-27", feature: "omageddon", kind: "update",
    title: "Gegenstände mit besonderer Wirkung",
    text: "In OMAgeddon haben viele Gegenstände jetzt eine besondere Wirkung, zum Beispiel Blitze aus der Dauerwelle. Angebote kannst du für den nächsten Laden festhalten.",
    details: "- **Werte:** Alle Verbesserungen lohnen sich jetzt ähnlicher, und jede ist kurz erklärt\n- **Übersicht:** Deine Figur hat einen hellen Umriss und einen Lebensbalken, damit du sie im Gedränge findest\n- **Controller:** Du kannst damit auch alle Menüs bedienen\n- **Handy:** Start und Laden brauchen weniger Platz\n- **Musik:** Es gibt jetzt Musik, die Lautstärke stellst du im Pausenmenü ein\n- **Nach dem Lauf:** Du siehst, welche Waffe wie viel Schaden gemacht hat und wer dich zuletzt getroffen hat",
  },
  {
    date: "2026-12-27", feature: "omageddon", kind: "neu",
    title: "Nach dem Sieg endlos weiterspielen",
    text: "Ein Stück geht noch: Wenn du in OMAgeddon HELFI besiegst, kannst du jetzt im Endlos-Modus mit deiner Ausrüstung weiterspielen. Dafür gibt es eine eigene Rangliste.",
    details: "- Gegner und Räume sind bunt gemischt, jede Welle wird schwerer\n- Alle fünf Wellen kommt ein Endgegner\n- Dein Sieg zählt sofort, beim Weiterspielen kannst du nichts verlieren",
  },
  {
    date: "2026-12-27", feature: "omageddon", kind: "update",
    title: "Zehn Wellen in vier Räumen",
    text: "In OMAgeddon spielt jetzt das Haus verrückt: Ein Lauf hat zehn Wellen in vier Räumen, dazu kommen vier neue Gegner und zwei neue Endgegner.",
    details: "- **Räume:** Wohnzimmer, rutschige Küche, Garten und Keller\n- **Neue Gegner:** Saugroboter, Toaster, falscher Enkel und Lautsprecher\n- **Endgegner:** das Küchenwunder 3000 in Welle 5 und der Hausassistent HELFI in Welle 10\n- **Freischaltungen:** Was du schon hast, behältst du. Hilde bekommst du jetzt in Welle 5, das Haarspray nach dem Küchenwunder\n- **Rangliste:** Bisherige Läufe bleiben stehen, mit zehn Wellen sind aber mehr Punkte drin",
  },
  {
    date: "2026-12-27", feature: "omageddon", kind: "update",
    title: "Hilde, Rosi, Gerda und Heinz freischalten",
    text: "Mini-Oma bekommt Verstärkung: In OMAgeddon kannst du jetzt Hilde, Rosi, Gerda und Heinz freischalten. Nach jedem Lauf kannst du uns außerdem mit ein paar Klicks sagen, was dir gefallen hat und was nicht.",
    details: "- **Hilde** hält viel aus, besiegte Gegner lassen manchmal heilende Suppe fallen\n- **Rosi** rammt Gegner in voller Fahrt\n- **Gerda** mischt in jedem Laden einmal gratis neu, ihr Schaden schwankt stark\n- **Heinz** stellt kleine Geschütze auf\n- Die Figuren Wächter und Blocky sind nicht mehr dabei",
  },
  {
    date: "2026-12-27", feature: "omageddon", kind: "neu",
    title: "OMAgeddon, unser Arena-Spiel", highlight: true,
    text: "Neu als Testversion: In OMAgeddon kämpfst du dich mit Mini-Oma durch fünf Wellen von Gegnern. Das Spiel ist noch nicht fertig, deine Rückmeldung hilft uns beim Weiterbauen.",
    details: "- **Freischaltungen:** Mit deinen Läufen bekommst du neue Waffen, Gegenstände und Figuren\n- **Rangliste:** Dein bester Lauf zählt. Sie kann während der Testphase zurückgesetzt werden\n- **Belohnungen:** Münzen und Rang-Punkte gibt es in der Testversion noch nicht",
  },
  {
    date: "2026-12-26", feature: "events", kind: "fix",
    title: "Enddatum bei mehrtägigen Events",
    text: "Geht ein Event über mehrere Tage, steht auf der Eventseite jetzt immer auch das Enddatum und nicht nur die Uhrzeit.",
  },
  {
    date: "2026-12-26", feature: "events", kind: "update",
    title: "Label „Spiel, wann du willst“",
    text: "Events ohne festen Termin erkennst du jetzt am Label „Spiel, wann du willst“. Bis wann du Zeit hast, steht auf der Eventseite.",
  },
  {
    date: "2026-12-26", feature: "turniere", kind: "fix",
    title: "Klarere Texte beim Melden von Ergebnissen",
    text: "Beim Melden deiner Ergebnisse ist nur noch dann von einem Gegner die Rede, wenn du auch einen hast. Sonst steht dort, dass ein Verwalter dein Ergebnis prüft.",
  },
  {
    date: "2026-12-25", feature: "events", kind: "fix",
    title: "iPhone-Fotos als Nachweis hochladen",
    text: "iPhone-Fotos im HEIF-Format und große Handyfotos kannst du jetzt als Nachweis hochladen, bei der Anmeldung zu Events und beim Melden von Match-Ergebnissen.",
  },
  {
    date: "2026-12-24", feature: "events-verwalten", kind: "fix",
    title: "Kein „Ergebnisse fehlen“ bei ausgefallenen Events",
    text: "Beim Verwalten deiner Events steht „Ergebnisse fehlen“ nicht mehr bei Events, die ausgefallen sind oder keine Teilnehmenden hatten.",
  },
  {
    date: "2026-12-24", feature: "events-verwalten", kind: "update",
    title: "Auf einen Blick, welche Events dich brauchen",
    text: "Beim Verwalten deiner Events siehst du jetzt auf einen Blick, welche Events gerade in der Anmeldung sind, laufen, abgestimmt werden oder auf den Abschluss warten – und welche davon dich brauchen.",
    details: "- **Kacheln:** Was gerade zu tun ist, steht direkt in der Kachel, ein Klick bringt dich hin\n- **Alle anzeigen:** Klappt die Liste mit allen Events der Phase auf, offene Aufgaben zuerst\n- **Anmeldungen bestätigen:** Warten Anmeldungen auf dich, siehst du die Anzahl und kommst direkt zum Prüfen",
  },
  {
    date: "2026-12-24", feature: "wallpaper-studio", kind: "update",
    title: "Zurück zu den Standardfarben",
    text: "Hast du im Wallpaper-Studio die Farben geändert, kommst du jetzt mit „Standardfarben“ zurück zu den ursprünglichen Farben des Motivs.",
  },
  {
    date: "2026-12-23", feature: "quests", kind: "neu",
    title: "Gemeinsames Monatsziel für alle",
    text: "Ab Januar gibt es jeden Monat ein gemeinsames Monatsziel für die ganze Community. Wer etwas beiträgt, bekommt bei 50, 75 und 100 % Münzen.",
    details: "- **Start im Januar:** Zusammen räumen wir Reihen in OMA Blocks ab\n- **Weitere Ziele:** zum Beispiel Event-Teilnahmen, Stimmen bei Umfragen, neue Ideen oder Münzen am Glücksrad\n- **Ihr entscheidet mit:** Ist ein Ziel geschafft, stimmt ihr über das nächste ab\n\nDen Stand siehst du auf der Startseite und bei den Quests.",
  },
  {
    date: "2026-12-23", feature: "quests", kind: "update",
    title: "Jede Woche fünf neue Quests", highlight: true,
    text: "Ab dem 28. Dezember gibt es jede Woche fünf neue Quests statt drei im Monat. Drei davon reichen für den Wochenbonus, du suchst dir also aus, was zu dir passt.",
    details: "- **Mehr Abwechslung:** neue Aufgaben rund um Events, Community-Board, OMA Blocks, GameSwipe und Discord\n- **Überraschungsquest:** eine Quest bleibt bis Mittwoch verdeckt und bringt doppelte Münzen\n- **Tage statt Menge:** Auf Discord zählt, an wie vielen Tagen du schreibst, nicht wie viel\n- **Fair bei Events:** Ein Event zählt für die Woche, in der es stattfand\n\nDie Quests vom Dezember laufen noch bis zum Monatsende.",
  },
  {
    date: "2026-12-22", feature: "wallpaper-studio", kind: "neu",
    title: "Wallpaper mit Team, Sieg oder Saison-Motiv", highlight: true,
    text: "Im Wallpaper-Studio kannst du jetzt auch dein ganzes Team oder deinen letzten Sieg aufs Bild bringen. Dazu kommen Saison-Motive wie Weihnachten und Formate für Twitch und Discord.",
    details: "- **Mein Team:** alle Mitglieder mit Bild und Name\n- **Mein Sieg:** gewonnene Events und deine Wanderpokale mit Platz und Datum. Nach einem Sieg kommst du auch direkt von der Eventseite dorthin\n- **Nur für kurze Zeit:** Motive passend zur Jahreszeit\n- **Alle Formate auf einmal:** nebeneinander ansehen, einzeln anpassen und zusammen herunterladen\n- **Neu dabei:** Twitch-Banner, Discord-Banner und Pausenbild für den Stream\n- **Auf dem Gerät:** zeigt dir vorab, was Uhr, Symbole oder Taskleiste verdecken\n- **Schriften:** Sci-Fi, Arcade und Einsatz",
  },
  {
    date: "2026-12-22", feature: "wallpaper-studio", kind: "neu",
    title: "Du mitten im OMA-Motiv",
    text: "Im Wallpaper-Studio sitzen dein Profilbild und dein Name jetzt mitten in unseren OMA-Motiven. Du kannst beides einzeln zeigen, frei verschieben, umfärben und in der Größe ändern.",
    details: "- **Sechs Motive**, zum Beispiel dein Bild im leuchtenden Hexagon, mit frei wählbaren Farben\n- **Bild:** Kreis, Sechseck, Quadrat oder freigestellt, mit verschiedenen Rahmen\n- **Name:** fünf Schriftarten, dazu Neon, Umriss oder Farbverlauf\n- **Signatur:** Bild und Name klein in der Ecke\n- **Aus deinem Profil:** Rang, Titel, Team und Wanderpokale sowie Rahmen, Aura und Namensfarbe aus dem Shop\n\nDu öffnest das Studio im OMA Hub über die Seite Downloads. In der Navigation hat es keinen eigenen Eintrag mehr.",
  },
  {
    date: "2026-12-22", feature: "downloads", kind: "update",
    title: "Hintergrundbilder in besserer Qualität",
    text: "Die Hintergrundbilder erscheinen in der Großansicht und im Wallpaper-Studio jetzt in deutlich besserer Qualität: Farbverläufe laufen weich aus, statt sichtbare Stufen zu zeigen.",
  },
  {
    date: "2026-12-22", feature: "turniere", kind: "neu",
    title: "Umfragen in den Absprachen",
    text: "In den Absprachen eines Events gibt es jetzt Umfragen, zum Beispiel zur ersten Map oder zur Uhrzeit. Bist du angemeldet, tippst du einfach auf deine Antwort und kannst sie bis zum Ende ändern.",
    details: "Laufende Umfragen stehen oben in den Absprachen. Alle sehen, wer wofür gestimmt hat. Münzen oder Punkte gibt es dafür nicht.\n\n**Für Veranstalter:** Über den Knopf neben dem Nachrichtenfeld startest du eine Umfrage mit zwei bis sechs Antworten, auf Wunsch mit Mehrfachauswahl und festem Ende.",
  },
  {
    date: "2026-12-22", feature: "events", kind: "neu",
    title: "Anmeldungen mit Bestätigung",
    text: "Bei manchen Turnieren und Specials prüft der Veranstalter jetzt jede Anmeldung, manchmal mit Screenshot, zum Beispiel von deinem Rang oder einem zurückgesetzten Profil. Du siehst auf der Eventseite, ob du schon bestätigt bist, und bekommst Bescheid.",
    details: "Beim Anmelden steht, was verlangt wird. Bis zur Bestätigung hast du noch keinen festen Platz, ist das Event dann voll, kommst du auf die Warteliste. Du kannst deine Angaben ändern oder die Anfrage zurückziehen. In der App sehen deinen Screenshot nur du und die Veranstalter, nach dem Event wird er gelöscht.\n\n**Für Veranstalter:** Unter „Zeit und Teilnahme“ schaltest du „Anmeldungen bestätigen“ ein, auf Wunsch mit Screenshot, Name und Rang im Spiel. Bei Reihen gilt es für alle Termine, wahlweise einmal pro Saison oder bei jedem Termin neu. Offene Anmeldungen prüfst du im Reiter „Teilnehmer“.",
  },
  {
    date: "2026-12-22", feature: "profil", kind: "fix",
    title: "Alle Halter eines Wanderpokals sichtbar",
    text: "Halten nach einem Teamsieg oder Gleichstand mehrere einen Wanderpokal, zeigt das Profil jetzt alle Halter statt nur einen. Und wird das Genre eines beendeten Events korrigiert, wandert der Pokal sofort zum richtigen Halter.",
  },
  {
    date: "2026-12-22", feature: "turniere", kind: "neu",
    title: "Skill-Index zählt, wie du gespielt hast",
    text: "Bei Skill-Index-Events zählt jetzt mit, wie du gespielt hast: Je nach Event bringen dir zum Beispiel deine Rolle, der Schwierigkeitsgrad oder die erreichte Welle einen Multiplikator auf deine Eventpunkte.",
    details: "Trag deine Werte so ein, wie sie im Spiel stehen – im Formular siehst du sofort, welche Multiplikatoren gelten und was am Ende herauskommt. Veranstalter legen die **Multiplikatoren** beim Event oder für eine ganze Reihe selbst fest: als Auswahl, als erreichte Zahl (in Stufen oder gleichmäßig) oder als Ja/Nein, auch mehrere zusammen und auf Wunsch je Statistik verschieden. Sie zählen nur für die Platzierung im Event, die Reihentabelle rechnet ohne sie. Fehlt eine Angabe in einer Meldung, ergänzt sie ein Verwalter beim Prüfen.",
  },
  {
    date: "2026-12-22", feature: "eventreihen", kind: "neu",
    title: "Eigene Spiele vorschlagen",
    text: "Bei Spielwahlen kannst du jetzt selbst Spiele vorschlagen – sie stehen sofort zur Abstimmung. Gibt die Reihe für den Termin Genres vor, sind nur Spiele aus diesen Genres möglich; andere siehst du ausgegraut mit dem Hinweis „falsches Genre“.",
    details: "Veranstalter legen beim Einrichten einer Reihe für jeden Termin fest, welche Genres zur Wahl stehen. Bei einem Genre steht der Wanderpokal gleich fest, bei mehreren entscheidet das Siegerspiel – passt es zu mehreren Pokalen, legen die Veranstalter ihn fest.",
  },
  {
    date: "2026-12-22", feature: "events-verwalten", kind: "update",
    title: "Wanderpokal beim Anlegen wählen",
    text: "Beim Anlegen von Events und Eventreihen wählst du jetzt selbst, für welchen Wanderpokal sie zählen. Passt das Spiel eindeutig zu einem Pokal, ist er schon vorausgewählt.",
    details: "Bei Reihen mit festem Spiel gilt die Wahl für alle Termine. Reihen ohne festes Spiel zählen entweder komplett für Community, oder jeder Termin wird einzeln zugeordnet.",
  },
  {
    date: "2026-12-22", feature: "gameswipe", kind: "neu",
    title: "Alle Spiele nach Genre sortiert",
    text: "Alle Spiele im Katalog und in GameSwipe sind jetzt Spielgenres zugeordnet – Action/Adventure, RPG, Simulation/Strategie, Shooter, Racing, Sport und mehr. Ein Spiel kann mehrere haben, und in der Spieleliste filterst du danach.",
    details: "Die Zuordnung kommt automatisch aus Steam und IGDB. Passt sie nicht oder fehlt sie, ordnen Mods das Spiel auf seiner Seite von Hand zu. Das Event-Genre „Strategie“ heißt jetzt „Simulation/Strategie“.",
  },
  {
    date: "2026-12-21", feature: "gameswipe", kind: "update",
    title: "Aufgeräumte Karten",
    text: "GameSwipe-Karten sind aufgeräumter: Die Beschreibung steht nur noch auf der Rückseite (Karte antippen), vorn sind dafür Badges wie Game Pass größer und besser zu sehen.",
  },
  {
    date: "2026-12-21", feature: "gameswipe", kind: "fix",
    title: "Karte nutzt am Handy wieder die ganze Höhe",
    text: "GameSwipe am Handy: Die Karte nutzt wieder die ganze Höhe bis knapp über die untere Leiste, ohne darunter zu rutschen. Der Hinweis nach jedem Wischen entfällt am Handy – Rückgängig geht über den Knopf oben.",
  },
  {
    date: "2026-12-20", feature: "obs-overlay", kind: "neu",
    title: "Übergänge beim Szenenwechsel",
    text: "Übergänge beim Szenenwechsel: Schaltest du über die Live-Steuerung um, läuft eine kurze Blende im Stil deines Overlays, und die Kacheln fliegen herein.",
    details: "Jeder Stil hat seine eigene Blende – z. B. Lichtstreifen bei Neon, Bildstörung bei Glitch, Pixel bei Retro; OMA Originals bringen ihre eigene mit. Nutzt du in OBS je Szene eine eigene Quelle, fliegen die Kacheln herein, sobald OBS die Szene zeigt – dazu passt in OBS der Übergang „Überblenden“ mit etwa 300 ms. Abschalten kannst du alles unter **Aussehen** neben dem Leicht-Modus.",
  },
  {
    date: "2026-12-20", feature: "obs-overlay", kind: "update",
    title: "Twitch-Logo vor jeder Chat-Nachricht",
    text: "Im Overlay-Chat steht jetzt vor jeder Nachricht das Twitch-Logo des Kanals, aus dem sie kommt – so sehen Zuschauer beim gemeinsamen Streamen und bei Community-Chats sofort, wer gemeint ist.",
  },
  {
    date: "2026-12-20", feature: "obs-overlay", kind: "neu",
    title: "Multichat mit anderen Kanälen",
    text: "Multichat im Overlay: Im Chat für OBS und in der Kamera-Szene mit Chat kannst du jetzt zusätzlich die Chats anderer Community-Kanäle einblenden, die gerade live sind.",
    details: "Unter **Mehr → Chats aus der Community** wählst du: nur dein Chat, alle Mitglieder, die live sind, oder nur ausgewählte Kanäle. Jede Nachricht zeigt farbig, aus welchem Kanal sie kommt; wer offline geht, fällt automatisch heraus.",
  },
  {
    date: "2026-12-20", feature: "community-board", kind: "fix",
    title: "Gewinner-Clips füllen das Board nicht mehr",
    text: "Gewinner-Clips füllen das Board nicht mehr: Der Clip des Jahres erscheint nicht noch einmal als eigener Eintrag, und gibt es mehrere Clips des Monats, stehen sie gemeinsam in einem Eintrag. Auf der Startseite zeigen Clips jetzt ihr Vorschaubild und ihren Titel statt „Neuer Beitrag“.",
  },
  {
    date: "2026-12-20", feature: "community-board", kind: "neu",
    title: "Neues aus dem Board auf der Startseite",
    text: "Auf der Startseite siehst du jetzt, was im Community-Board neu ist: Unter der Begrüßung erscheint für jeden neuen Eintrag ein rundes Profilbild, und „Heute für dich“ sagt Bescheid, was seit deinem letzten Besuch dazugekommen ist.",
    details: "Angetippte Bilder werden grau, und sobald du das Board öffnest, ist alles gesehen. Eventvorschläge zu deinen Lieblingsspielen und Beiträge zu Events, bei denen du dabei warst, bekommen einen Stern und stehen in „Heute für dich“ an erster Stelle.",
  },
  {
    date: "2026-12-20", feature: "benachrichtigungen", kind: "update",
    title: "Benachrichtigungen je Thema einstellen",
    text: "Benachrichtigungen neu sortiert: Du stellst jetzt je Thema ein, ob es in der App, per Push oder per Discord kommt, und kannst eine Ruhezeit festlegen, in der nachts nichts aufs Handy kommt.",
    details:
      "- **Einstellungen** (Profil → Einstellungen): neue Themen *Community-Board & Jobs*, *Gameserver* und *Community* (Geburtstage, Nachricht und Umfrage des Tages, Rückblicke). Diese liefen bisher unter „Admin-Nachrichten“.\n" +
      "- **Ruhezeit**: z. B. 22 bis 8 Uhr kein Push und keine Discord-DM. In der App findest du trotzdem alles.\n" +
      "- **Benachrichtigungs-Seite**: Filter nach Thema und Gruppen nach Tag (Heute, Gestern …).\n" +
      "- Texte in App und Push zeigen keine Sternchen mehr, und doppelte Emojis fallen weg.\n" +
      "- OMA Blocks: Start, Finale und Platzierung im Turnier kommen jetzt auch als Push. Ergebnisse laufen nicht mehr unter „Battle Cards“.\n" +
      "- Die tägliche Discord-Aktivität kommt nur noch in der App und ersetzt die vom Vortag.\n" +
      "- Deine bisherigen Einstellungen bleiben erhalten.",
  },
  {
    date: "2026-12-20", feature: "community-board", kind: "update",
    title: "Beiträge ohne Bild fallen mehr auf",
    text: "Beiträge und Eventvorschläge ohne Bild fallen jetzt mehr auf: Eventvorschläge erscheinen als Plakat mit dem Cover des Spiels, Text-Beiträge als Zitat in Farbe, und Beiträge zu einem Event zeigen dessen Cover.",
    details: "Auch auf der Übersicht sind die Karten unter „Aus der Community“ jetzt gleich breit. Ohne Bild bekommen sie einen Farbverlauf je Art mit Titel und dem Anfang des Textes.",
  },
  {
    date: "2026-12-20", feature: "obs-overlay", kind: "update",
    title: "Greenscreen je Szene einstellen",
    text: "Greenscreen bzw. freigestellte Kamera stellst du jetzt je Szene ein: So bist du z. B. im Spiel ohne Hintergrund zu sehen und in der Kamera-Szene für Talk und Chat mit deinem echten Hintergrund.",
    details: "Den Schalter findest du im Spiel und in der Pause unter **Kamera & Name**, für die Kamera-Szene direkt dort. Wer bisher den Greenscreen eingeschaltet hatte, hat ihn weiter in allen drei Szenen.",
  },
  {
    date: "2026-12-20", feature: "obs-overlay", kind: "neu",
    title: "Szene „Kamera“ für Momente ohne Spiel",
    text: "Neue Szene „Kamera“ für Momente ohne Spiel: Deine Kamera steht groß in einem Rahmen im Stil deines Overlays, vor deinem gewählten Hintergrund.",
    details: "Drei Varianten: **Nur Kamera**, **Kamera + Infos** (rechts Turnier- bzw. Community-Widgets, die sich abwechseln) und **Kamera + Chat** (rechts dein Twitch-Chat – ohne extra Quelle in OBS). Unter der Kamera stehen auf Wunsch dein Name, letzter Follower, letzter Sub, Follower-Ziel und deine Socials. Du findest sie unter Szenen → Kamera, in der Live-Steuerung und als festen Link.",
  },
  {
    date: "2026-12-20", feature: "obs-overlay", kind: "neu",
    title: "Schalter für Greenscreen und freigestellte Kamera",
    text: "Für Greenscreen und freigestellte Kameras gibt es jetzt einen eigenen Schalter: Statt eines Kastens steht ein leuchtender Boden unter dir, und in der Kamera-Szene stehst du im Rahmen vor deinem Hintergrund oder ganz frei im Bild.",
  },
  {
    date: "2026-12-20", feature: "eventreihen", kind: "update",
    title: "Eigenes Symbol für Tabellenpunkte",
    text: "Tabellenpunkte haben jetzt ein eigenes Symbol, ein kleines Siegertreppchen. So verwechselst du sie nicht mehr mit Rang-Punkten (Diamant).",
  },
  {
    date: "2026-12-20", feature: "profil", kind: "update",
    title: "Profil aufgeräumt",
    text: "Das Profil ist aufgeräumt: Der Kopf zeigt Rang, Punkte, Siege und Events, und „Letzte Events“ zeigt nur noch die nächsten und die letzten drei Events.",
    details: "Neu ist der Kasten **Laufende Reihen** mit deinem aktuellen Tabellenplatz. Auf fremden Profilen zeigt **Ihr beide** jetzt auch eure Bilanz: in wie vielen gemeinsamen Events wer vorne lag. Münzen siehst du nur noch im eigenen Profil.",
  },
  {
    date: "2026-12-20", feature: "profil", kind: "neu",
    title: "Alle deine Platzierungen",
    text: "Unter „Erfolge“ gibt es die neue Übersicht „Platzierungen“: alle Plätze in vergangenen Events, mit Bilanz und Filter fürs Podest. Sie ist auf jedem Profil zu sehen.",
  },
  {
    date: "2026-12-20", feature: "profil", kind: "fix",
    title: "Geteilte Siege und Team-Siege zählen mit",
    text: "Profil und Jahresrückblick zählen Event-Siege jetzt genauso wie die Rangliste. Geteilte erste Plätze und Team-Siege fehlten dort bisher.",
  },
  {
    date: "2026-12-20", feature: "turniere", kind: "update",
    title: "„Fand nicht statt“ statt leerer Ergebnisse",
    text: "Events, die nicht stattgefunden haben, werden als „Fand nicht statt“ markiert, auch in Eventreihen. Es gibt dafür keine Ergebnisse, keine Umfrage und keine Belohnungen.",
  },
  {
    date: "2026-12-20", feature: "obs-overlay", kind: "update",
    title: "Feste Plätze in Pause, Intro und Outro",
    text: "Pause, Intro und Outro haben jetzt feste Plätze statt freier Anordnung: Du wählst nur noch, welche Widgets wo zu sehen sind – alles steht automatisch sauber und symmetrisch.",
    details: "In der **Pause** steht dein Titel in der Mitte, links und rechts gibt es je einen Platz oben und unten. Jedem Widget gibst du einen der vier Plätze; stehen mehrere auf demselben Platz, wechseln sie sich ab. Community-Clips unter dem Titel und die Fußzeile schaltest du extra an. In **Intro, Clips und Outro** schaltest du Titel, Clip-Player mit Clip-Info, Fußzeile und Raid-Tipps an oder aus. Was du bisher angeordnet hattest, bleibt eingeschaltet.",
  },
  {
    date: "2026-12-20", feature: "obs-overlay", kind: "update",
    title: "Alle Alert-Einstellungen an einem Ort",
    text: "Alle Alert-Einstellungen findest du jetzt unter Aussehen → Feinschliff → Alerts – zusammen mit Look und Ton. Der eigene Bereich „Alerts“ ist dafür weggefallen.",
  },
  {
    date: "2026-12-20", feature: "obs-overlay", kind: "update",
    title: "Acht Stile mit mehr Charakter",
    text: "Die acht Overlay-Stile haben jetzt mehr Charakter: eigene Verzierungen an den Kacheln, ein eigener Pausen-Titel, leichte Effekte in der Pause und ein eigener Auftritt für Alerts.",
    details: "**OMA Glas** bekommt einen Lichtreflex und weiche Lichtpunkte, **Neon** flackernde Leuchtröhren, **Arena** Warnstreifen und Blitzlichter, **Retro** eine Pixel-Münze und einen blinkenden Cursor, **Brutal** Klebeband und harte Schatten, **Glitch** Störstreifen und einen Barcode, **Synthwave** eine Sonne, Sternenhimmel und Chrom-Schrift. **Minimal** bleibt bewusst ruhig – nur eine feine Linie in deiner Farbe. Im Leicht-Modus bleibt alles still.",
  },
  {
    date: "2026-12-20", feature: "obs-overlay", kind: "neu",
    title: "Ein Klick, ein kompletter Look", highlight: true,
    text: "Ein Stil ist jetzt ein Komplett-Look: Mit einem Klick passen Kacheln, Pausen-Hintergrund, Kamera-Rahmen und auch deine Alerts samt Ton zusammen – und wechseln mit, wenn du den Stil änderst oder ein Event seinen eigenen Look mitbringt.",
    details: "Neu ist der Alert-Look **Wie Stil**: Er nutzt die Kachel deines Stils und bringt eigene Effekte mit – Störstreifen bei Glitch, Funkeln bei der Level-UP-League, Herzen beim Spenden-Stream, Schnee und Sterne bei der Weihnachtsfeier. Dazu gibt es fünf neue Töne. Unter **Aussehen** wählst du direkt unter dem Stil die Anordnung („Wie anordnen?“), und im **Feinschliff** änderst du gezielt Farben & Schrift, Hintergrund, Kamera-Rahmen oder Alerts – dort siehst du auch, was du selbst gewählt hast und was dem Stil folgt. Die Vorschau zeigt jetzt Spiel, Pause und einen Beispiel-Alert. Der Bereich **Alerts** enthält nur noch Inhalte, Position, Dauer und Lautstärke. Wer bisher selbst einen Alert-Look oder Ton gewählt hat, behält ihn.",
  },
  {
    date: "2026-12-20", feature: "obs-overlay", kind: "update",
    title: "Overlay-Einstellungen aufgeräumt",
    text: "Die Overlay-Einstellungen sind aufgeräumt: vier Bereiche statt sechs Reitern – Aussehen, Szenen, Alerts und Mehr. Der Pausen-Hintergrund passt sich jetzt von selbst deinem Stil an.",
    details: "**Aussehen** bündelt Stil, Hintergrund, Kamera-Rahmen und Leicht-Modus; Farben und Schrift stehen eingeklappt im **Feinschliff**, Regeln je Spiel oder Reihe und das Verhalten bei Events unter **Automatisch wechseln**. **Szenen** zeigt je Szene alles an einem Ort: Im Spiel (umschaltbar zwischen Normal und Turnier), Pause sowie Intro · Clips · Outro mit Texten und Clip-Auswahl. Wer schon verbunden ist, sieht oben nur noch eine Zeile mit Status, Link und Live-Steuerung. Hast du nie einen Hintergrund gewählt, gilt ab jetzt „Passend zum Stil“ – eine eigene Wahl bleibt erhalten. Der Assistent fragt jetzt nach Stil und Anordnung, und in der Live-Steuerung steht der Szenenwechsel ganz oben.",
  },
  {
    date: "2026-12-20", feature: "obs-overlay", kind: "neu",
    title: "Eigene Designs für OMA Originals",
    text: "OMA Originals bekommen eigene Overlay-Designs: Leaderboard, Level-UP-League, OMA Blocks, Weihnachtsfeier, Geburtstag, Jubiläum und Spenden-Stream – mit Verzierungen, Bewegung und eigenen Partikeln in der Pause.",
    details: "Die Designs gibt es nur für OMA Originals. Die Eventleitung wählt sie im Reiter **Overlay** des Events oder der Reihe, und alle Streamer des Originals bekommen sie automatisch. Beim Leaderboard ist die Hauptfarbe die Saisonfarbe. Die Vorschau zeigt jetzt neben dem Spiel auch die Pause, und für alle gibt es zwei neue Schriften: „Festlich“ und „Freundlich“.",
  },
  {
    date: "2026-12-20", feature: "turniere", kind: "update",
    title: "Durchschnitt nach Platzierung werten",
    text: "Durchschnittswerte können jetzt die Platzierung je Runde werten: Ist „Endplatzierung tracken“ an, gewinnt der beste Ø Platz. Die übrigen Werte entscheiden nur bei Gleichstand.",
    details: "Die Leitung muss nicht alle Plätze eintragen. Wer in einer Runde mitspielt, aber keinen Platz hat, zählt als nächster Platz nach dem letzten eingetragenen: Sind nur Platz 1–3 eingetragen, zählen alle anderen als Platz 4. Runden ganz ohne eingetragenen Platz zählen nicht. Vorher ließ sich der Haken bei Durchschnittswerten zwar setzen, ein Feld zum Eintragen kam aber nie.",
  },
  {
    date: "2026-12-19", feature: "blocks", kind: "neu",
    title: "Musik und Soundeffekte",
    text: "OMA Blocks hat jetzt Musik und Soundeffekte. Die Musik wird mit jedem Level schneller und voller, und wenn dein Feld eng wird, zieht die Spannung an.",
    details: "Musik und Effekte stellst du in den Spiel-Einstellungen getrennt ein oder schaltest sie ganz ab. Die Musik ist eigens für OMA Blocks gemacht – du kannst also ohne Sorge streamen.",
  },
  {
    date: "2026-12-19", feature: "obs-overlay", kind: "neu",
    title: "Stil wechselt automatisch je Spiel",
    text: "Eigene Design-Regeln fürs OBS-Overlay: Lege fest, dass ein Spiel oder eine Eventreihe automatisch einen anderen Stil bekommt – etwa Arena bei Rocket League.",
    details: "Du findest die Regeln oben im Design-Reiter. Eine Spiel-Regel greift bei Events mit diesem Spiel und auch beim normalen Streamen, wenn deine Twitch-Kategorie passt; Reihen-Regeln gehen Spiel-Regeln vor. Gibt ein Event selbst einen Look vor, entscheidet weiter deine Wahl unter „Bei Events“.",
  },
  {
    date: "2026-12-19", feature: "obs-overlay", kind: "neu",
    title: "Events mit eigenem Overlay-Look",
    text: "Events und Eventreihen können jetzt einen eigenen Overlay-Look vorgeben. Wer das Event streamt, bekommt Stil und Farben des Events – bei OMA Originals immer, sonst nach eigener Wahl.",
    details: "Eventleitungen finden den neuen Reiter „Overlay“ in den Event- und Reihen-Einstellungen; Termine einer Reihe übernehmen deren Look, wenn sie keinen eigenen haben. Streamer legen unter Design → Bei Events fest, ob sie den Look ganz, nur seine Farben oder gar nicht übernehmen. Kamera-Rahmen, Namensbanner und Socials bleiben dabei an ihrem Platz.",
  },
  {
    date: "2026-12-19", feature: "obs-overlay", kind: "fix",
    title: "Eigene Zeile in deiner Zweitfarbe",
    text: "Die Markierung deiner eigenen Zeile in Tabelle, Turnierbaum und Teilnehmerliste nimmt jetzt die Zweitfarbe deines Designs an, statt immer lila zu bleiben.",
  },
  {
    date: "2026-12-19", feature: "obs-overlay", kind: "neu",
    title: "Drei neue Stile: Brutal und mehr",
    text: "Drei neue Overlay-Stile, die sich deutlich vom OMA-Look abheben: Brutal (schwarze Blöcke, Großbuchstaben, harte Schatten), Glitch (Farbversatz, Scanlines, kurze Störblitze) und Synthwave (80er-Retro mit Gitterboden und Chrom-Schrift).",
    details: "Du findest sie unter Design. Farben, Schrift, Ecken und Deckkraft lassen sich wie bei allen Stilen anpassen. Im Leicht-Modus laufen die Effekte ohne Dauer-Animation.",
  },
  {
    date: "2026-12-19", feature: "obs-overlay", kind: "neu",
    title: "Kamera-Rahmen, Namensbanner und Social-Leiste",
    text: "Neu im OBS-Overlay: ein Kamera-Rahmen, ein Namensbanner und eine Social-Leiste. Du findest sie unter Layout → Kamera & Rahmen, getrennt einstellbar für Spiel und Pause.",
    details: "Der Kamera-Rahmen ist innen durchsichtig – deine Kamera legst du in OBS darunter. Die Einstellungen zeigen dir dafür genau Position und Größe in Pixeln. In der Pause spart das Overlay den Hintergrund an dieser Stelle aus. Format (16:9, 4:3, Quadrat, Hochkant) und Rahmen-Stil wählst du selbst, die Farben kommen aus deinem Design. Die Social-Leiste wechselt zwischen bis zu sechs Einträgen (Twitch, YouTube, TikTok, Instagram, X, Discord oder eine eigene Seite).",
  },
  {
    date: "2026-12-19", feature: "obs-overlay", kind: "neu",
    title: "Eigener Design-Reiter mit fünf Stilen",
    text: "Dein OBS-Overlay hat jetzt einen eigenen Design-Reiter: Wähle einen Stil – OMA Glas, Neon, Minimal, Arena oder Retro – und passe Hauptfarbe, Zweitfarbe, Schrift, Ecken und Deckkraft an.",
    details: "Die Vorschau zeigt deine Änderungen sofort, offene OBS-Quellen übernehmen sie nach ein, zwei Sekunden. Der Leicht-Modus funktioniert mit jedem Stil.",
  },
  {
    date: "2026-12-19", feature: "uebersicht", kind: "update",
    title: "Mit einem Tipp aufs Bild zum Event",
    text: "Auf der Übersicht kommst du jetzt auch mit einem Tipp aufs Coverbild der großen Event-Karte direkt zum Event.",
  },
  {
    date: "2026-12-18", feature: "clips", kind: "neu",
    title: "Clips im Community-Board", highlight: true,
    text: "Clips sind jetzt Teil des Community-Boards: Neue Clips und die Sieger von Clip des Monats und des Jahres erscheinen im Feed, und zu jedem Clip kannst du einen Beitrag schreiben.",
    details: "Jeder Clip hat eine eigene Seite mit allen Beiträgen dazu. Im Feed zeigt der Filter „Clips“ nur Clips und Beiträge dazu. Läuft gerade eine Clip-Abstimmung, steht oben im Board ein Hinweis.",
  },
  {
    date: "2026-12-18", feature: "allgemein", kind: "update",
    title: "Navigation aufgeräumt",
    text: "Die Navigation ist aufgeräumt: Clips und Funktionen findest du jetzt im Community-Board, Gameserver unter Games. Die Community-Seite am Handy zeigt oben, was gerade los ist, und die wichtigsten Bereiche mit einem kurzen Stand.",
  },
  {
    date: "2026-12-18", feature: "rewind", kind: "update",
    title: "Rewind mit Profilbildern, Covern und Pokalen",
    text: "OMA Rewind und Dein Replay zeigen jetzt Profilbilder mit Rahmen, Aura und Namensfarbe, dazu Spiel-Cover, Pokale, die Gesichter der Aktivsten des Monats und eine Mini-Rangliste rund um deinen Platz. Die Story füllt auf dem Handy den ganzen Bildschirm.",
    details: "Teilen kannst du einzelne Folien, alle Folien auf einmal als Bilderserie für Instagram oder WhatsApp — oder das Ganze als Video für Reels, TikTok und Status. Das Video entsteht direkt auf deinem Gerät.",
  },
  {
    date: "2026-12-17", feature: "funktionen", kind: "neu",
    title: "Neue Seite „Funktionen“",
    text: "Neue Seite „Funktionen“: alles, was die App kann, was sich zuletzt getan hat — und dein Feedback dazu. Sie ersetzt die Roadmap.",
    details: "Zu jeder Funktion kannst du Probleme melden, Wünsche äußern, Fragen stellen oder Lob dalassen. Ideen für ganz neue Funktionen wünschst du dir unter „Neue Funktion“.",
  },
  {
    date: "2026-12-17", feature: "community-board", kind: "update",
    title: "Ideen für die App jetzt unter „Funktionen“",
    text: "Im Community-Board geht es jetzt um Beiträge, Anleitungen und Eventvorschläge. Ideen für die App wünschst du dir ab sofort unter „Funktionen“ — alte Ideen bleiben über ihren Link lesbar.",
  },
  {
    date: "2026-12-17", feature: "rewind", kind: "neu",
    title: "OMA Rewind und Dein Replay", highlight: true,
    text: "OMA Rewind fasst jeden Monat zusammen, was in der Community los war — dazu gibt es „Dein Replay“ mit deiner persönlichen Woche.",
  },
  {
    date: "2026-12-14", feature: "hub-studio", kind: "update",
    title: "Streamtitel und Spiel direkt ändern",
    text: "In OMA Hub Studio kannst du jetzt Streamtitel und Spiel ändern, den Multichat mit Kanal-Logos nutzen und Spiele für die Spieleliste vorschlagen.",
  },
  {
    date: "2026-12-12", feature: "rang-punkte", kind: "update",
    title: "Neues Punktesystem", highlight: true,
    text: "Neues Punktesystem: Münzen und Rang-Punkte werden beim Abschluss eines Events nach festen Regeln verteilt — für alle Events gleich, egal wer sie anlegt.",
    details: "Teilnahme 20 Münzen, Platz 1–3 im Turnier 150/100/50 Münzen, Platz 1–10 bekommen 10 bis 1 Rang-Punkte. Bei Events ohne Sieger gibt es 1 Rang-Punkt fürs Mitmachen, Specials zählen doppelt. Alles Weitere unter „Rang-Punkte und Rangliste“ und „Münzen“.",
  },
  {
    date: "2026-12-11", feature: "teams", kind: "neu",
    title: "Feste Teams mit Lineup", highlight: true,
    text: "Teams: Gründe ein festes Team mit Lineup und tritt gemeinsam bei Team-Events an.",
  },
  {
    date: "2026-12-10", feature: "gameswipe", kind: "update",
    title: "Themen als Fenster, „Rückgängig“ oben",
    text: "GameSwipe am Handy: Themen öffnen sich als Fenster, „Rückgängig“ sitzt jetzt oben und die Karten passen sich besser an den Bildschirm an.",
  },
  {
    date: "2026-12-07", feature: "downloads", kind: "update",
    title: "Erst das Motiv, dann das Format",
    text: "Wallpaper: Erst das Motiv wählen, dann das Format — 4K, Ultrawide oder fürs Handy. Neu dabei ist außerdem das Stream-Deck-Plugin.",
  },
  {
    date: "2026-12-07", feature: CHANGELOG_GENERAL, kind: "fix",
    title: "Nach dem Login zurück zur vorigen Seite",
    text: "Nach dem Login landest du wieder auf der Seite, von der du kamst — auch mit Link-Parametern.",
  },
  {
    date: "2026-12-07", feature: "hub-studio", kind: "update",
    title: "Events direkt aus der App leiten",
    text: "OMA Hub Studio verbindest du jetzt im Profil unter OBS-Overlay. Verwalter leiten Events direkt aus der App: Check-in, Ergebnisse und Teilnehmerliste.",
  },
  {
    date: "2026-12-07", feature: "clips", kind: "update",
    title: "Clips als YouTube-Link einreichen",
    text: "Clips aus OMA Hub Studio kannst du jetzt auch als YouTube-Link einreichen.",
  },
  {
    date: "2026-12-07", feature: "spendenpool", kind: "fix",
    title: "„Du unterstützt OMA“ nur im Spendenmonat",
    text: "„Du unterstützt OMA“ erscheint nur noch, wenn du im laufenden Monat gespendet hast.",
  },
  {
    date: "2026-12-05", feature: "obs-overlay", kind: "update",
    title: "Twitch-Login und Alerts fürs Overlay",
    text: "Twitch-Login im Profil, Follower- und Sub-Kacheln sowie Alerts im OMA-Design fürs Overlay.",
  },
];

/** Einträge einer Funktion (neueste zuerst) */
export function changelogFor(slug: string): ChangelogEntry[] {
  return CHANGELOG.filter((e) => e.feature === slug);
}

/** Stabiler Schlüssel eines Eintrags (für "Neu seit deinem letzten Besuch" und React-Keys) */
export function changelogKey(e: ChangelogEntry, i: number): string {
  return `${e.date}-${e.feature}-${i}`;
}
