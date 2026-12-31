/**
 * Funktionen-Katalog (/funktionen): alle Funktionen der App plus Erklärungen ("So funktioniert OMA").
 * Ersetzt die frühere Roadmap. Gepflegt im Code — wer eine Funktion baut oder spürbar ändert, passt
 * den Eintrag hier an und schreibt eine Zeile ins Änderungsprotokoll (changelog.ts). Siehe AGENTS.md.
 *
 * Bewusst ohne Imports (kein prisma): wird von Server- und Client-Komponenten genutzt.
 * Slugs nie umbenennen — Feedback in der Datenbank hängt daran (FeatureFeedback.feature).
 */

/** color und image geben jedem Bereich sein eigenes Gesicht (Banner auf /funktionen, Kopf der Detailseiten) */
export const FEATURE_AREAS = [
  { key: "grundlagen", label: "So funktioniert OMA", tagline: "Punkte und Münzen einfach erklärt", color: "#fbbf24", image: "/funktionen/muenzen.webp" },
  { key: "events", label: "Events", tagline: "Mitspielen, tippen, selbst leiten", color: "#fb7185", image: "/funktionen/events.webp" },
  { key: "community", label: "Community", tagline: "Clips, Beiträge und Rangliste", color: "#fb923c", image: "/funktionen/community.webp" },
  { key: "games", label: "Games", tagline: "Spielen, sammeln, Münzen verdienen", color: "#a78bfa", image: "/game-covers/omageddon.jpg" },
  { key: "streaming", label: "Streaming", tagline: "Dein Stream im OMA-Look", color: "#38bdf8", image: "/funktionen/streaming.webp" },
  { key: "hub", label: "OMA Hub", tagline: "Unterstützen, einkaufen, herunterladen", color: "#facc15", image: "/funktionen/hub.webp" },
  { key: "profil", label: "Profil und App", tagline: "Deine Erfolge und Einstellungen", color: "#2dd4bf", image: "/funktionen/pokale.webp" },
] as const;

export type FeatureArea = (typeof FEATURE_AREAS)[number]["key"];

/** Name eines Icons aus components/icons.tsx (die Seite löst ihn auf) */
export type FeatureIcon =
  | "Award" | "BookOpen" | "Bell" | "Briefcase" | "CalendarDays" | "CalendarPlus" | "CheckSquare" | "Clapperboard"
  | "Coins" | "Crown" | "Download" | "Gamepad2" | "Gem" | "Gift" | "Handshake" | "Heart" | "History" | "Home"
  | "ImagePlus" | "Lightbulb" | "Megaphone" | "MessageSquare" | "Monitor" | "Puzzle" | "Radio" | "Repeat"
  | "Server" | "ShoppingBag" | "Sparkles" | "Star" | "Swords" | "Target" | "Trophy" | "Tv2" | "User" | "Users"
  | "Vote" | "Wand2";

export interface FeatureDef {
  slug: string;
  /** "guide" = Erklärung (Punkte, Münzen), "feature" = Funktion der App */
  kind: "feature" | "guide";
  area: FeatureArea;
  title: string;
  icon: FeatureIcon;
  /** Ein Satz für die Kachel */
  summary: string;
  /** Eigenes Bild (Pfad unter /public), sonst das des Bereichs */
  image?: string;
  /** Als Frage oben unter „Entdecken“ zeigen */
  question?: string;
  /**
   * Ausführliche Vorstellung (Markdown, MarkdownLite). Absätze, die mit "**Überschrift:**" beginnen,
   * werden auf der Detailseite zu aufklappbaren Abschnitten (sections.ts).
   */
  body: string;
  /** "So geht's" — kurze Schritte */
  steps?: string[];
  /** "Öffnen" führt hierhin */
  href?: string;
  /** Seiten, die zu dieser Funktion gehören (Präfixe) — für den Feedback-Knopf */
  routes: string[];
  /** Seit wann es die Funktion gibt (YYYY-MM-DD) — die ersten 30 Tage gilt sie als "Neu" */
  since?: string;
  /** Nur für eingeloggte Mitglieder nutzbar (Gäste sehen die Vorstellung trotzdem) */
  membersOnly?: boolean;
}

export const FEATURES: FeatureDef[] = [
  // ── So funktioniert OMA ─────────────────────────────────────────────────────
  {
    slug: "rang-punkte", kind: "guide", area: "grundlagen", title: "Rang-Punkte und Rangliste", icon: "Trophy",
    image: "/funktionen/rangliste.webp", question: "Wie funktioniert die Rangliste?",
    summary: "Wofür es Rang-Punkte gibt und wie die Rangliste entsteht.",
    href: "/leaderboard", routes: ["/leaderboard"],
    body:
      "Rang-Punkte zeigen, wie erfolgreich du bei OMA-Events bist. Sie bestimmen deinen Platz in der **Rangliste** — " +
      "gesamt und im aktuellen Monat. Ausgeben kann man sie nicht.\n\n" +
      "**So bekommst du Rang-Punkte**\n" +
      "- **Turniere:** Platz 1 bis 10 bekommen 10 bis 1 Rang-Punkte. Bei geteilten Plätzen bekommen alle den Wert des besseren Platzes.\n" +
      "- **Mitmachen:** Bei Events ohne Sieger — und bei Spieleabenden und Trainings — gibt es 1 Rang-Punkt fürs Mitspielen.\n" +
      "- **Mindestens 3:** Haben weniger als 3 Leute mitgespielt, gibt es für das Event keine Rang-Punkte. Münzen und Tabellenpunkte gibt es trotzdem.\n" +
      "- **Umfragen:** Wirst du bei einer Turnier-Umfrage zum Sieger gewählt, gibt es 3 Rang-Punkte. Bei Turnier-Reihen können es auch weniger oder keine sein.\n" +
      "- **Specials:** Bei Special-Events zählt alles doppelt.\n" +
      "- **Eventreihen:** Jeder Termin zählt wie ein eigenes Event. Für die Endtabelle kann es einen Saisonbonus geben.\n" +
      "- **OMAgeddon:** Ab Januar 2027 bekommen Platz 1 bis 10 der Monats-Rangliste im Endlos-Modus 10 bis 1 Rang-Punkte.\n\n" +
      "Im Team-Modus zählt der Platz deines Teams. Woher deine Rang-Punkte kommen, siehst du im Profil unter „Letzte Events“.",
  },
  {
    slug: "muenzen", kind: "guide", area: "grundlagen", title: "Münzen", icon: "Coins",
    image: "/funktionen/muenzen.webp", question: "Wie bekomme ich Münzen?",
    summary: "Wie du Münzen verdienst und wofür du sie ausgeben kannst.",
    href: "/points", routes: ["/points"],
    body:
      "Münzen sind die Belohnung fürs Mitmachen. Deinen Kontostand, die Wochenbilanz und den ganzen Verlauf findest du auf der Seite **Münzen**.\n\n" +
      "**So verdienst du Münzen**\n" +
      "- **Events:** 20 Münzen für jede Teilnahme. Bei Turnieren gibt es für Platz 1 bis 3 zusätzlich 150, 100 und 50 Münzen.\n" +
      "- **Abstimmen:** 10 Münzen, wenn du bei einem Event abstimmst. Wer eine Turnier-Umfrage gewinnt, bekommt 50 Münzen, bei Turnier-Reihen je nach Einstellung auch weniger oder keine.\n" +
      "- **Specials:** Bei Special-Events wird alles verdoppelt.\n" +
      "- **Discord:** 10 Münzen für jede volle Stunde im Sprachkanal, höchstens 2 Stunden am Tag.\n" +
      "- **Wochenquests:** 40 Münzen je Quest, 80 für die Überraschung und 60 extra, wenn du drei in einer Woche schaffst.\n" +
      "- **Monatsziel:** 50 Münzen bei 50 %, weitere 50 bei 75 % und 100 bei 100 %, wenn du etwas beigetragen hast.\n" +
      "- **Community-Ziele der Spiele:** Ab Januar 2027 in OMA Blocks und OMAgeddon je 25 Münzen bei 50 %, 25 bei 75 % und 50 bei 100 %, wenn du mitgemacht hast.\n" +
      "- **OMAgeddon:** 100 Münzen, wenn du den Wochenlauf gewinnst. Ab Januar 2027 gibt es am Monatsende für die Endlos-Rangliste 150, 100 und 50 Münzen für Platz 1 bis 3 und 20 Münzen für alle, die mitgemacht haben.\n" +
      "- **Glücksrad:** Einmal am Tag drehen im Shop.\n" +
      "- **Profil:** Je 500 Münzen einmalig für Bio, Geburtstag, Banner, Twitch-Kanal und Lieblingsspiele.\n" +
      "- **Kleinigkeiten:** Mitglieder einladen, Geburtstag, GameSwipe-Serien, OMA Rewind ansehen und das Bewerten von Beiträgen im Community-Board (5 Münzen je Bewertung, höchstens fünfmal am Tag).\n\n" +
      "**Wofür du Münzen ausgibst**\n" +
      "Im **Shop** tauschst du Münzen gegen Profilrahmen, Auren, Profil-Hintergründe, Titel und Namensfarben.",
  },
  // ── Events ──────────────────────────────────────────────────────────────────
  {
    slug: "events", kind: "feature", area: "events", title: "Events", icon: "CalendarDays",
    question: "Wie mache ich bei einem Event mit?",
    summary: "Alle kommenden Events finden und dich mit einem Klick anmelden.",
    href: "/events", routes: ["/events"],
    body:
      "In der Eventliste stehen alle Turniere, Spieleabende, Trainings und Specials der Community. " +
      "Du siehst Spiel, Termin, freie Plätze und wer schon dabei ist, und meldest dich direkt an. " +
      "Vor dem Start erinnern dich die App und der Discord-Bot.\n\n" +
      "Events mit dem Label **Challenge** haben keinen festen Termin: Du suchst dir innerhalb des Zeitraums selbst aus, wann du spielst, und meldest dein Ergebnis mit Screenshot. Einsteigen und melden kannst du auch noch nach dem Ende, bis die Challenge abgeschlossen wird oder die Meldefrist vorbei ist. Bis wann das geht, steht auf der Eventseite.\n\n" +
      "Bei manchen Turnieren und Specials bestätigt der Veranstalter jede Anmeldung, auf Wunsch mit Screenshot, zum Beispiel von deinem Rang im Spiel. " +
      "Dann schickst du eine Anfrage, siehst auf der Eventseite ihren Stand und bekommst Bescheid, sobald darüber entschieden ist. Einen festen Platz hast du erst mit der Bestätigung.",
    steps: ["Event in der Liste antippen", "„Anmelden“ drücken", "Vor dem Start einchecken", "Mitspielen und Ergebnisse ansehen"],
  },
  {
    slug: "turniere", kind: "feature", area: "events", title: "Turniere und Ergebnisse", icon: "Swords",
    question: "Wie melde ich mein Ergebnis?",
    summary: "Turnierbaum, Gruppen, Matches und Ergebnisse jedes Events.",
    href: "/events", routes: ["/tournament"],
    body:
      "Jedes Event hat eine eigene Seite mit Teilnehmern, Check-in, Turnierbaum oder Gruppenphase, Umfragen und Ergebnissen. " +
      "Spieler melden ihre Match-Ergebnisse selbst, die Event-Leitung bestätigt sie. Nach dem Abschluss stehen Platzierungen, " +
      "Belohnungen und Beiträge zum Event auf derselben Seite. Gibt es zu einem Event eine Geschichte in OMAgeddon, startest du sie dort.\n\n" +
      "Über den Teilen-Knopf machst du aus dem Event Bilder und Videos für Instagram, TikTok, YouTube Shorts, WhatsApp oder Discord. Format und Text richten sich nach dem Ziel. Du wählst selbst, welche mitkommen: vorher Einladung, Überblick und wer dabei ist, " +
      "nach dem Abschluss Platzierungen, Rangliste, Zahlen, Bestwerte und deine eigene Bilanz. „Video“ macht aus deiner Auswahl ein einziges Video. Werden Werte gesammelt oder im Liga-Modus gespielt, zeigt es auch, wie sich die Rangliste verschoben hat. Hast du mitgespielt, erzählt es mit „Mein eigener Weg“ deine Geschichte. Unter „Anpassen“ stellst du Format und Umfang ein, mit „Eigene Auswahl“ bestimmst du Folien und Reihenfolge selbst. Den fertigen Beitragstext kannst du anpassen und kopieren.\n\n" +
      "In den Absprachen klärst du alles rund ums Event mit den anderen. Die Event-Leitung kann dort Umfragen starten, zum Beispiel zur ersten Map. " +
      "Abstimmen können alle Angemeldeten, und jeder sieht, wer wofür gestimmt hat.\n\n" +
      "Bei manchen Skill-Index-Events gibt es Multiplikatoren auf deine Punkte, zum Beispiel für deine Rolle, den Schwierigkeitsgrad oder die erreichte Welle. " +
      "Du gibst sie beim Melden mit an, gerechnet wird automatisch — trag deine Werte also so ein, wie sie im Spiel stehen.",
    steps: ["Event öffnen", "Rechtzeitig einchecken", "Nach jedem Match das Ergebnis melden", "Am Ende Platzierung und Belohnung ansehen"],
  },
  {
    slug: "eventreihen", kind: "feature", area: "events", title: "Eventreihen", icon: "Repeat",
    summary: "Wiederkehrende Events mit gemeinsamer Tabelle über alle Termine.",
    href: "/events", routes: ["/events/series"],
    body:
      "Eine Eventreihe fasst mehrere Termine zusammen, zum Beispiel einen wöchentlichen Spieleabend oder eine Turnier-Saison. " +
      "Jeder Termin zählt wie ein eigenes Event, dazu gibt es eine Tabelle über die ganze Reihe — bei Turnier-Reihen auf Wunsch mit Saisonbonus. " +
      "Die Tabelle zeigt, an wie vielen Events du teilgenommen, wie viele du gewonnen und wie viele Tabellenpunkte du gesammelt hast. Alle weiteren Statistiken stehen in der „Vollständigen Tabelle“ darunter.\n\n" +
      "Über **„Reihe teilen“** verschickst du Tabelle, Zahlen, Bestwerte, Termin-Sieger oder deine eigene Bilanz als Bilder. Sind mindestens zwei Termine gespielt, " +
      "zeigt **„Video“** auch den animierten Verlauf: Ein Video mit deinen ausgewählten Folien, in dem sich die Platzierungen von Termin zu Termin verschieben. Der Schalter **„Mein eigener Weg“** zeigt deinen eigenen Weg durch die Saison. Oben wählst du das Ziel (Instagram, TikTok, YouTube Shorts, WhatsApp oder Discord), danach richten sich Format und Text. Unter „Anpassen“ stellst du Format und Umfang ein, mit „Eigene Auswahl“ bestimmst du Folien und Reihenfolge selbst. Den fertigen Beitragstext kannst du anpassen und kopieren.\n\n" +
      "Spielt eine Reihe immer dasselbe Spiel, sind alle Punkte Tabellenpunkte. Den Termin gewinnt, wer die meisten Stat-Punkte holt, oder wer bei der Statistik vorn liegt, die die Event-Leitung mit 🏆 markiert hat. Bei wechselnden Spielen bestimmen eigene Eventpunkte den Sieger eines Termins.\n\n" +
      "Bei manchen Reihen stimmt ihr über das Spiel jedes Termins ab. Auf der Eventseite hakst du alle Spiele an, die du spielen würdest, " +
      "und kannst selbst Spiele vorschlagen — sie stehen sofort zur Wahl. Legt die Reihe für einen Termin Genres fest, kommen nur Spiele " +
      "aus diesen Genres infrage; andere siehst du in der Liste ausgegraut. Auch OMA Blocks kann gewinnen, außer bei Terminen mit Teams: Dann spielt ihr ein Blocks-Turnier. Für welchen Wanderpokal der Termin zählt, steht dabei.",
  },
  {
    slug: "vorhersagen", kind: "feature", area: "events", title: "Vorhersagen", icon: "Target",
    summary: "Tippe vor dem Start, wer ein Turnier gewinnt.",
    href: "/events/vorhersagen", routes: ["/events/vorhersagen"], membersOnly: true,
    body: "Bei vielen Events kannst du vorher tippen, wie es ausgeht, und Münzen darauf setzen. Liegst du richtig, gewinnst du Münzen dazu — mit einer Serie richtiger Tipps noch mehr.",
  },
  {
    slug: "events-verwalten", kind: "feature", area: "events", title: "Events erstellen und leiten", icon: "CalendarPlus",
    summary: "Eigene Events anlegen, Teilnehmer einchecken und Ergebnisse eintragen.",
    href: "/events/verwalten", routes: ["/events/verwalten"], membersOnly: true,
    body:
      "Mitglieder können eigene Events anlegen — Spieleabend, Training oder Turnier. Ein Assistent führt durch Spiel, Termin, Format und Plätze. " +
      "Beim Verwalten zeigen dir Kacheln, welche Events in der Anmeldung sind, laufen, abgestimmt werden oder auf den Abschluss warten; was dich braucht, steht direkt darin, und „Alle anzeigen“ klappt die ganze Liste auf. " +
      "Beim Abschluss werden Münzen und Rang-Punkte nach festen Regeln automatisch verteilt, egal wer das Event angelegt hat. " +
      "Bei Turnieren und Specials mit Siegern kannst du **Anmeldungen bestätigen** lassen und dafür einen Screenshot, den Namen oder den Rang im Spiel verlangen. Offene Anmeldungen siehst du beim Verwalten in den Kacheln; du prüfst sie im Reiter „Teilnehmer“, einzeln oder mehrere auf einmal. " +
      "Bei Reihen gilt eine Bestätigung für die ganze Saison oder nur für den einzelnen Termin. " +
      "Bei Challenges und Challenge-Reihen stellst du eine **Meldefrist** ein: Bis dahin können Teilnehmer nach dem Ende noch einsteigen und Ergebnisse melden, höchstens 5 Tage lang. " +
      "Mods können dort auch **Automatisch abschließen** einschalten: Nach der Meldefrist bleiben 48 Stunden zum Prüfen, dann verteilt die App die Belohnungen. Ergebnisse zählen dann nur mit Screenshot, und du kannst jederzeit anhalten oder selbst abschließen. " +
      "Das **Genre** legt fest, für welchen Wanderpokal das Event zählt: Es ist aus den Spielgenres vorausgewählt, wenn es eindeutig passt, sonst wählst du es selbst. " +
      "Bei Reihen mit festem Spiel gilt es für alle Termine; ohne festes Spiel zählen entweder alle Termine für Community, oder jeder Termin wird einzeln zugeordnet. " +
      "Im Skill-Index-Modus kannst du **Multiplikatoren** für die Punkte einrichten. Bei Reihen mit festem Spiel zählen sie auch in der Reihentabelle. Wovon sie abhängen, legst du frei fest: eine Auswahl (Rolle, Schwierigkeitsgrad, Charakter), eine erreichte Zahl (Wellen, Level) oder Ja/Nein. " +
      "Mehrere Regeln werden miteinander multipliziert, und bei Auswahlen kann der Faktor je Statistik verschieden sein. " +
      "Auf der Verwaltungsseite einer Reihe stehen unter den Terminen auch ihre **vergangenen Saisons**. " +
      "In den Absprachen auf der Eventseite startest du über den Knopf neben dem Nachrichtenfeld eine **Umfrage** für alle Angemeldeten. " +
      "Läuft nach dem Event eine Siegerumfrage, etwa zum MVP, kannst du einzelne Mitglieder davon ausschließen. " +
      "Im Reiter **Overlay** gibst du einem Event oder einer ganzen Reihe einen eigenen Look fürs OBS-Overlay der Streamer – bei OMA Originals auch eines der exklusiven Original-Designs.",
    steps: ["„Verwalten“ öffnen und „Neues Event“ wählen", "Spiel, Termin und Format festlegen", "Teilnehmer einchecken und Ergebnisse bestätigen", "Event abschließen — Belohnungen gehen automatisch raus"],
  },
  {
    slug: "teams", kind: "feature", area: "events", title: "Teams", icon: "Users",
    image: "/funktionen/teams.webp", question: "Wie gründe ich ein Team?",
    summary: "Feste Teams mit Lineup gründen und gemeinsam bei Events antreten.",
    href: "/teams", routes: ["/teams"], since: "2026-12-11",
    body:
      "Gründe ein Team mit deinen Leuten, lege ein Lineup fest und meldet euch gemeinsam für Team-Events an. " +
      "Im Team-Modus zählt die Platzierung des Teams. Interne Team-Events laufen als Training.",
  },

  // ── Community ───────────────────────────────────────────────────────────────
  {
    slug: "rangliste", kind: "feature", area: "community", title: "Rangliste", icon: "Crown",
    image: "/funktionen/rangliste.webp",
    summary: "Wer bei OMA vorne liegt — gesamt und in diesem Monat.",
    href: "/leaderboard", routes: [],
    body: "Die Rangliste sortiert alle Mitglieder nach Rang-Punkten, mit Monatswertung, Trend und Medaillen für Podiumsplätze. Wie die Punkte entstehen, steht unter „Rang-Punkte und Rangliste“.",
  },
  {
    slug: "community-board", kind: "feature", area: "community", title: "Community-Board", icon: "MessageSquare",
    summary: "Beiträge, Fotos, Clips und Anleitungen aus der Community.",
    href: "/community-board", routes: ["/community-board", "/interviews"],
    body:
      "Im Feed teilen Mitglieder Beiträge zu Events, Fotos, Clips, Berichte, Interviews und Anleitungen zu Spielen. " +
      "Mit Daumen und Kommentaren zeigst du, was dir gefällt. " +
      "Neue Clips und die Sieger von Clip des Monats und Clip des Jahres erscheinen ebenfalls im Feed. Zu jedem Clip kannst du einen Beitrag schreiben, " +
      "der Filter „Clips“ zeigt nur Clips und Beiträge dazu. " +
      "Was seit deinem letzten Besuch neu ist, siehst du auf der Startseite: als runde Profilbilder unter der Begrüßung und als Hinweis in „Heute für dich“ — " +
      "Eventvorschläge zu deinen Lieblingsspielen und Beiträge zu Events, bei denen du dabei warst, zuerst.",
  },
  {
    slug: "eventvorschlaege", kind: "feature", area: "community", title: "Eventvorschläge", icon: "Lightbulb",
    summary: "Wünsch dir ein Event — und finde Leute, die es mit dir organisieren.",
    href: "/community-board?neu=vorschlag", routes: [],
    body: "Du hättest gern ein bestimmtes Event? Schlag es im Community-Board vor. Andere sagen „Ich wäre dabei“, jemand übernimmt die Organisation und legt daraus ein echtes Event an.",
  },
  {
    slug: "community-jobs", kind: "feature", area: "community", title: "Büro", icon: "Briefcase",
    summary: "Ideen und Werkzeuge für deine Beiträge im Community-Board.",
    href: "/community-board/buero", routes: ["/community-board/buero"], membersOnly: true,
    body:
      "Im Büro findest du Ideen und Werkzeuge für alles, was im Community-Board landet. Es ist für alle offen.\n\n" +
      "**Vorschläge für dich:** Was du gerade teilen könntest. Zuerst kommt, was dich betrifft: deine Events, Events, bei denen du angemeldet warst, und liegen gebliebene Entwürfe. " +
      "Danach folgen Bitten von anderen und allgemeine Ideen. Was nicht passt, blendest du aus. Ein Punkt am Menüeintrag zeigt dir, dass es neue Vorschläge gibt.\n\n" +
      "**Werkzeuge:** Event bewerben (auch als Kampagne), Rückblick, Interview, Grafik, Collage, Spieletipp, Mediathek mit Alben und Bildwünschen sowie Anleitungen.\n\n" +
      "**Deine Beiträge:** Entwürfe, geplante und veröffentlichte Beiträge zum Weiterschreiben, Ändern oder Löschen.\n\n" +
      "**Anderen helfen:** Auf einer eigenen Seite bietest du Trainings an, beantwortest Hilfe-Anfragen, begleitest neue Spieler und verwaltest deine Anleitungen.",
  },
  {
    slug: "clips", kind: "feature", area: "community", title: "Clips", icon: "Clapperboard",
    image: "/funktionen/clips.webp",
    summary: "Die besten Clips der Community, mit Clip des Monats und des Jahres.",
    href: "/clip-galerie", routes: ["/clip-galerie", "/clip-des-monats", "/clip-des-jahres", "/community-board/clip"],
    body: "Reiche deine besten Momente ein. Jeden Monat wählt die Community den Clip des Monats, am Ende des Clip-Jahres den Clip des Jahres. In der Galerie bleiben alle Sieger sichtbar. " +
      "Clips findest du im Community-Board unter „Clips“. Jeder Clip hat eine eigene Seite mit allen Beiträgen dazu — mit „Beitrag schreiben“ ergänzt du deinen eigenen.",
  },
  {
    slug: "rewind", kind: "feature", area: "community", title: "OMA Rewind", icon: "History",
    image: "/funktionen/rewind.webp",
    summary: "Der Monatsrückblick der Community — und dein persönliches Replay der Woche.",
    href: "/rewind", routes: ["/rewind", "/replay"], since: "2026-12-17",
    body: "OMA Rewind fasst jeden Monat zusammen, was in der Community los war. Montags bis mittwochs gibt es dazu **Dein Replay** mit deiner persönlichen Woche. Wer eine Ausgabe bis zum Ende ansieht, bekommt 10 Münzen. Wer vorkommt, erscheint mit seinem Profildesign. Teilen geht als einzelne Folie, als Bilderserie mit allen Folien oder als Video (Hochformat für Reels und Storys, Querformat für YouTube).",
  },
  {
    slug: "wer-wir-sind", kind: "feature", area: "community", title: "Wer wir sind", icon: "Handshake",
    summary: "Unsere Community kurz vorgestellt, für alle, die uns noch nicht kennen.",
    href: "/wir", routes: ["/wir"], since: "2026-12-29",
    body:
      "Die Seite erzählt, was uns wichtig ist, wie alles anfing und was wir spielen. Sie ist ohne Anmeldung sichtbar, du kannst den Link also " +
      "einfach weiterschicken. Ob du mit Name, Profilbild und Clips auf dieser Seite und den offiziellen OMA-Kanälen vorkommen darfst, entscheidest du selbst: " +
      "im Profil unter **Einstellungen → Teilen**. Ohne deine Zustimmung kommst du dort nicht vor.",
  },
  {
    slug: "gameserver", kind: "feature", area: "games", title: "Gameserver", icon: "Server",
    summary: "Die Gameserver der Community — mit Status und Abstimmung über neue.",
    href: "/servers", routes: ["/servers"],
    body: "Hier siehst du alle Gameserver der Community mit Status und freien Plätzen. Über **„Zugang anfragen“** meldest du dich an. Sobald das Team zustimmt, zeigt dir **„Beitreten“** Adresse und Passwort. Darunter stehen die Spiele, die als Nächstes einen Server bekommen könnten. Sag dort, ob du gelegentlich oder regelmäßig dabei wärst.",
  },

  // ── Games ───────────────────────────────────────────────────────────────────
  {
    slug: "gameswipe", kind: "feature", area: "games", title: "OMA GameSwipe", icon: "Gamepad2",
    summary: "Spiele nach links oder rechts wischen — und herausfinden, was alle spielen wollen.",
    href: "/spiele", routes: ["/spiele"],
    body:
      "Wische durch Spiele oder nimm die Knöpfe: rechts heißt **„Am Start“**, links **„Nicht meins“**, nach oben **„Will ich“** (kommt auf deine Wunschliste). Auf der Karte siehst du gleich, worum es geht, wann das Spiel erscheint und wer schon am Start ist. Tippst du sie an, dreht sie sich um und zeigt Beschreibung, Bilder und alle Angaben. Mit „Zurück“ holst du die letzte Karte wieder. " +
      "Unter **„Stapel“** wählst du, was du durchwischst, zum Beispiel nur Angebote oder Koop-Spiele. Ist außer dir noch jemand bei einem Spiel am Start, habt ihr ein **Match** und könnt gleich eine Runde planen. Aus allen Swipes entsteht, worauf die Community Lust hat. " +
      "Unter **„Was zocken wir?“** tippst du an, wer mitspielt, und siehst, welche Spiele alle haben und wem noch etwas fehlt. Die Runde kannst du als Link teilen, und aus jedem Treffer lässt sich direkt ein Event planen. Unter **„Alle Spiele“** siehst du alles auf einen Blick, mit Suche, Schnellfiltern und Sortierung, und triffst deine Wahl über den Knopf oben rechts auf der Karte. „Nicht meins“ ist dort ausgeblendet, am Ende der Liste holst du es zurück. Jedes Spiel hat eine eigene **Seite** mit Bildern, Preis, Bewertung und allen, die mitspielen würden. Tippe dort Gesichter an, um mit ihnen „Was zocken wir?“ zu öffnen. Für 15 Karten an einem Tag gibt es 10 Münzen, der Balken über der Karte zeigt, wie viele noch fehlen. Auch wer mehrere Tage in Folge wischt, bekommt Münzen. " +
      "Jedes Spiel gehört zu einem oder mehreren **Spielgenres** (z. B. Shooter, Racing, RPG, Simulation/Strategie) — danach kannst du die Liste filtern. Auch unsere eigenen Spiele **OMA Blocks** und **OMAgeddon** sind dabei, auf ihrer Seite startest du sie mit „Jetzt spielen“. Passt eine Zuordnung nicht, ordnen Mods sie von Hand neu zu.",
  },
  {
    slug: "blocks", kind: "feature", area: "games", title: "OMA Blocks", icon: "Puzzle",
    image: "/game-covers/oma-blocks.jpg",
    summary: "Das Puzzlespiel der Community — solo oder im Duell.",
    href: "/games/blocks", routes: ["/games/blocks"],
    body: "Spiele OMA Blocks allein oder im Versus gegen andere. Oben siehst du, wie viele Punkte dir bis zu deinem Bestwert, zum nächsten Platz der Monatsrangliste oder zum nächsten Monatsziel fehlen. Am Handy spielst du mit den Knöpfen oder wischst auf dem Feld: seitlich bewegt, tippen dreht, runter lässt fallen, hoch hält den Stein. Im Versus schicken volle Linien den anderen graue Reihen, und wer zuletzt übrig ist, gewinnt. Die Runde startet, sobald im Raum alle „Bereit“ gedrückt haben. Du kannst auch nur zuschauen, bei offenen Räumen, mit einem Raumcode und bei Turnieren. Bis zu 20 Leute können pro Raum zuschauen. Wer streamt, kopiert sich auf der Versus-Seite einen Link für OBS. Es gibt Ranglisten, Blocks-Events und Belohnungen. In Turnieren bekommst du in jeder Runde Punkte nach deinem Platz. Oben auf der Turnierseite steht, wie es für dich steht und was dir fürs Finale fehlt. Ab Januar 2027 habt ihr jeden Monat ein gemeinsames **Community-Ziel**, zum Beispiel Reihen abräumen. Dafür zählen gewertete Solo-Runden. Bei 50, 75 und 100 % bekommen alle 25, 25 und 50 Münzen, die mitgemacht haben. Beim Spielen läuft eigene Musik, die mit dem Level schneller und voller wird und antreibt, wenn dein Feld fast voll ist. Lautstärke von Musik und Effekten stellst du in der Pause oder in den Einstellungen ein.",
  },
  {
    slug: "omageddon", kind: "feature", area: "games", title: "OMAgeddon", icon: "Swords", since: "2026-12-27",
    summary: "Arena-Spiel mit der Altmeisterin: Kampagne mit Geschichte, Endlos-Modus mit Rangliste.",
    href: "/games/omageddon", routes: ["/games/omageddon"], membersOnly: true,
    body:
      "**Deine Meinung:** Wir bauen OMAgeddon weiter aus. Nach jedem Lauf kannst du uns mit ein paar Klicks sagen, was dir gefallen hat, was nicht und welche Ideen du hast. Das ist freiwillig, und nur die Admins können es lesen.\n\n" +
      "**Kampagne, Endlos oder Wochenlauf:** Auf dem Startbildschirm wählst du den Modus, deine Figur, die Startwaffe und die Schwierigkeit. Ein goldener Haken zeigt, mit welchen Waffen und auf welchen Stufen du schon gewonnen hast. Die Kampagne erzählt eine Geschichte und endet nach zehn Wellen. Im Endlos-Modus spielst du, bis du verlierst, und kämpfst um die Rangliste.\n\n" +
      "**Die Geschichte:** Jede Kampagne erzählt ein Stück Geschichte unserer Community. Vor dem Start, an jedem neuen Ort, vor den Endgegnern und nach dem Sieg reden die Figuren miteinander. Das passiert in jedem Lauf, und du kannst jedes Gespräch überspringen. Was du schon erlebt hast, liest du auf dem Startbildschirm unter „Geschichte“ nach.\n\n" +
      "**Kapitel 1, „Old Masters Origins“:** Erle, Kleinholz und Siltstorm sitzen im selben Reisebus, und trotzdem zockt jeder für sich. Verkaufsautomat RABATTO lässt niemanden aussteigen. Hier erfährst du, wie die drei wieder zusammenfinden und mit Oma, der Altmeisterin, die Old Masters Allies gründen. Erles Old Masters zocken zusammen, Kleinholz und Siltstorm streamen mit KleinstormTV auf Twitch, und am Ende kommt beides zusammen. Die drei sitzen und stehen auch während der Wellen dabei. Die Freundschaft und die Running Gags sind echt, die Busfahrt ist erfunden. Im Reisebus kündigt ein Schild jede Kurve an, dann rutscht alles zur Seite. Heizdecken springen dich an und machen dich langsamer, Rollkoffer kommen als Reihe mit einer Lücke, und aus Gratis-Geschenken springt ein Teufel, sobald du nahe kommst oder sie besiegst. Kurz darauf knallt es im roten Kreis, auch für andere Gegner, und Geschenke in der Nähe gehen gleich mit hoch. Mit etwas Glück regnet es stattdessen Münzen. In Welle 5 bläst der Vollautomat heißen Dampf. In Welle 10 dreht RABATTO am Glücksrad, und oben im Bild steht, was gleich kommt. Zum Schluss wandert das Kleingedruckte durch den Saal: Lauf durch die Lücke.\n\n" +
      "**Geschichten:** Neben den Kapiteln gibt es kleinere Kampagnen aus unserer Community, mit eigenen Gesprächen, Orten und Gegnern. LAN-Keller, Bolzplatz und Kleinholz’ Schreinerei gibt es nur dort, ebenso Kabelsalat, Offenes Mikro, Camper und Update und die Endgegner Holzwurm und Alter Server. Zurzeit schreiben sie die Admins. Du findest sie auf dem Startbildschirm unter „Community-Ziel“, sobald welche veröffentlicht sind, und kannst sie nach deinem ersten Sieg in „Old Masters Origins“ spielen. Kurze haben fünf Wellen, lange zehn. Manche erzählen von einem echten Event: Dann ist es auf der Karte verlinkt, und auf der Event-Seite steht „Diese Geschichte spielen“. Jede hat ihre eigenen fünf Stufen und deinen eigenen Bestwert. Für Münzen, Rangliste, Community-Ziele und Freischaltungen zählen sie nicht.\n\n" +
      "**Community-Ziele:** Ab Januar 2027 gibt es jeden Monat ein gemeinsames Ziel, zum Beispiel Gegner besiegen oder Wellen überstehen. Bei 50, 75 und 100 % bekommen alle 25, 25 und 50 Münzen, die mitgemacht haben. Dazu kommen **Special-Ziele**: Schafft ihr sie zusammen, schaltet ihr für alle etwas frei, zum Beispiel eine Figur, eine Waffe oder eine neue Funktion in der App. Es zählen alle gewerteten Läufe, nicht nur Siege. Den Stand siehst du auf dem Startbildschirm unter „Community-Ziel“. Laufende Special-Ziele stehen auch auf der Übersicht und bei den Events.\n\n" +
      "**Gegner:** Saugroboter rasen geradeaus, bis sie irgendwo anstoßen. Toaster werfen Toast, der dort landet, wo es am Boden leuchtet. Der falsche Enkel klaut Münzen und rennt weg: Erwischst du ihn, bekommst du sie zurück. Der Lautsprecher ruft Verstärkung, schalte ihn also zuerst aus. Das Glitch springt dorthin, wo es flimmert, und schießt dann. Schnecken ziehen eine Schleimspur, die dich bremst. Die Waschmaschine ist langsam und zäh: Ist sie besiegt, springen drei Socken heraus. Einige dieser Gegner triffst du zurzeit nur im Endlos-Modus, genau wie das Küchenwunder 3000, das mit Kartoffeln wirft, und einen Endgegner, dessen Namen noch niemand kennt.\n\n" +
      "**Räume:** In der Küche rutschst du auf Pfützen. Im Garten und im Keller halten Beete, Zwerge und Fernseher Gegner und Schüsse auf.\n\n" +
      "**Endgegner:** Du kannst sie besiegen oder nur überstehen, bis die Zeit um ist. Besiegen lohnt sich: Du bekommst 30 Münzen, 500 Punkte (auf höheren Stufen mehr) und am Küchentisch ein Geschenk, mindestens ein Sonntagsstück. Danach hast du kurz Ruhe, und alle Münzen fliegen von selbst zu dir. Nach dem Finale gibt es keinen Küchentisch mehr, dort zählen die Punkte.\n\n" +
      "**Liegen gebliebene Münzen:** Was du am Ende einer Welle nicht aufgehoben hast, bekommst du zur Hälfte. Nach einem besiegten Endgegner geht nichts verloren.\n\n" +
      "**Gefahr von außen:** Pfeile am Bildrand zeigen, von wo Gegner kommen. Rot steht für Endgegner, Gold für Anführer und Diebe mit deinen Münzen.\n\n" +
      "**Unterbrechen:** Im Menü wählst du „Später weiterspielen“, auch am Küchentisch. Lädst du die Seite neu oder schließt sie, kannst du den Lauf im selben Browser später fortsetzen. Er wartet auf dem Startbildschirm unter „Weiterspielen“. Startest du einen neuen, fragt dich das Spiel vorher, denn der angefangene ist dann weg.\n\n" +
      "**Freischaltungen:** Mit deinen Läufen schaltest du drei Waffen, sieben Gegenstände und sechs Figuren frei. In der Sammlung steht alles auf beleuchteten Regalen, Fehlendes nur als Schatten. Tipp einen Schatten an, um seine Aufgabe zu sehen und ihn als Ziel anzuheften. Tippst du eine freigeschaltete Figur oder Waffe an, spielst du gleich damit. Zu Beginn spielst du mit der Altmeisterin „Old Masters Origins“ auf Stufe 1. Dein erster Sieg öffnet Stufe 2, Erle, den Endlos-Modus und den Wochenlauf, und auch jede weitere Stufe bringt etwas Neues. Für die letzten Freischaltungen brauchst du viele Läufe und Siege mit allen Startwaffen. Als Sieg zählt, wenn du alle Wellen eines Kapitels oder des Wochenlaufs überstehst. Der Endlos-Modus und die kleineren Geschichten zählen dafür nicht. Entscheidend ist die Waffe, mit der du startest, egal was du unterwegs kaufst oder verkaufst. Die Ziele stehen in der Sammlung auf dem Startbildschirm. Freischaltungen bringen Abwechslung, aber keine besseren Werte.\n\n" +
      "**Schwierigkeit:** Jede Kampagne hat fünf Stufen, von „Kaffeeklatsch“ bis „OMAgeddon“. Du beginnst auf Stufe 1, jeder Sieg auf deiner höchsten Stufe schaltet die nächste frei. Weiter oben halten die Gegner mehr aus, ab Stufe 3 kommen goldene Anführer dazu. Dafür gibt es bis zu zweieinhalbmal so viele Punkte.\n\n" +
      "**Wochenlauf:** Er öffnet sich nach deinem ersten Sieg in „Old Masters Origins“. Von Montag bis Sonntag spielen alle mit derselben Figur und Waffe auf derselben Stufe gegen dieselben Wellen. Du darfst es so oft versuchen, wie du willst. Überstehst du alle Wellen, bekommst du **100 Münzen**, einmal pro Woche. Eine Rangliste gibt es dafür nicht.\n\n" +
      "**Gegenstände mit Wirkung:** Manche Gegenstände können mehr als Werte ändern. Die Dauerwelle verschießt Blitze, das Sofakissen fängt den ersten Treffer jeder Welle ab, der Gartenzwerg lenkt Gegner ab, und die Heizdecke heilt dich, wenn du kurz stehen bleibst.\n\n" +
      "**Küchentisch:** Zwischen den Wellen kaufst du bei Oma in der Küche ein. Am Tisch sitzen vier der anderen Figuren, und eine davon hat einen Kommentar oder Tipp für dich. Unten stehen immer deine Münzen, „Neu auftischen“ mit dem Preis und „Welle starten“. Am PC liegen deine Waffen, Gegenstände und Werte rechts neben dem Tisch, am Handy darunter. Gegenstände und Werte klappst du dort mit einem Tipp auf. Die Farbe der Karte zeigt, was darauf liegt: Waffen sind grün, Alltagsstücke graublau, Sonntagsstücke blau und Erbstücke lila mit goldenem Rand. Auf jeder Karte steht groß, welchen Wert ein Gegenstand um wie viel anhebt (grün) oder senkt (rot). Tippst du die Beschreibung an, siehst du die genaue Wirkung, dein Set und deine Werte vorher und nachher. Leuchtet eine Waffe grün, kannst du sie mit einer von deinen verschmelzen. Hast du zwei gleiche, erscheint neben „Welle starten“ ein goldener Knopf zum Verschmelzen. Tippst du eine deiner Waffen an, siehst du ihre Werte und kannst sie verkaufen. Sind alle Plätze belegt, führt dich „Platz schaffen“ dorthin. Mit „Zurücklegen“ machst du einen Kauf rückgängig, bis du neu auftischen lässt oder die nächste Welle startest. Mit dem Schloss reservierst du ein Angebot für den nächsten Laden, dann leuchtet die Karte golden. Nach Welle 5 steigen die Preise stärker, dann reichen deine Münzen meist nur für zwei oder drei Angebote. Tippst du einen deiner Werte an, steht da, was er bewirkt.\n\n" +
      "**Seltene Gegenstände:** Neben dem Alltagsstück gibt es jeden Gegenstand als Sonntagsstück und, ab Welle 5, als Erbstück. Die Vorteile sind größer, Nachteile und Wirkung bleiben gleich, dafür kosten sie mehr. Sind deine Waffenplätze voll, passen die angebotenen Waffen meistens zum Verschmelzen.\n\n" +
      "**Sets:** Je drei Gegenstände gehören zusammen. Mit zwei verschiedenen Teilen bekommst du einen Bonus auf einen Wert, mit allen dreien eine besondere Wirkung. Es gibt die Sets Kaffeepause, Lesestunde, Sprechstunde, Spaziergang, Sparstrumpf und Feierabend. Auf der Karte steht, zu welchem Set ein Gegenstand gehört. Unter „Deine Sets“ siehst du, was dir noch fehlt und was das Set bringt. Die Seltenheit spielt dabei keine Rolle. Für Lesestunde, Sparstrumpf und Feierabend musst du einzelne Teile erst freischalten.\n\n" +
      "**Kodex:** Vom Startbildschirm und aus der Pause heraus öffnest du den Kodex. Er stellt dir Gegner, Figuren, Ausrüstung und die wichtigsten Regeln vor. Tipp ein Bild an, um mehr zu lesen. Was du noch nicht kennst oder freigeschaltet hast, bleibt ein Umriss mit einem Hinweis, wie du es bekommst. Bei Gegnern stehen auch ein kleiner Steckbrief und wie oft du sie besiegt hast, bei Gegenständen das passende Set. Am Handy wischst du zur Seite, um weiterzublättern. Neue Einträge siehst du nach dem Lauf. Oben wechselst du direkt zwischen Kodex und Sammlung, wenn du vom Startbildschirm kommst.\n\n" +
      "**Gast des Tages:** Nach Welle 3, 6 und 9 sitzt ein Gast mit am Küchentisch. Montags bringt Postbote Günther ein Überraschungspaket, dienstags verschreibt Dr. Weber mehr Leben für weniger Schaden, mittwochs kauft Flohmarkt-Rudi eine Waffe zum doppelten Verkaufspreis. Donnerstags verbessert Enkelin Mia eine Waffe, freitags tauscht Frau Krause einen Gegenstand gegen einen selteneren, samstags macht der Kater ein Angebot billiger, und sonntags gibt dir jemand, der seinen Namen nicht verrät, Münzen, dafür wird die nächste Welle härter. Du musst nichts annehmen. Zurücknehmen lässt sich das Angebot nicht. Es zählt der Tag, an dem du den Lauf startest. Im Wochenlauf ist es die ganze Woche derselbe Gast. Im Endlos-Modus kommen alle reihum.\n\n" +
      "**Levelaufstieg:** Nach einer Welle suchst du dir für jedes neue Level eine von vier Verbesserungen aus. Du siehst den Wert vorher und nachher. Gefällt dir keine, bekommst du für Münzen aus dem Lauf vier andere. Das wird mit jedem Mal teurer.\n\n" +
      "**Pause:** Hier siehst du, wie dein Lauf steht. Unter „Ausrüstung“ findest du deine Waffen, Gegenstände, Sets und Werte. Bei „Schadenszahlen“ wählst du, ob du alle siehst, nur Volltreffer oder keine. Treffer gegen dich stehen immer da.\n\n" +
      "**Nach dem Lauf:** Auf Omas Kassenbon siehst du, wofür es wie viele Punkte gab und wie nah du an deinem Bestwert warst. Daneben liegen deine Freischaltungen und dein nächstes Ziel. Über die Kacheln unten öffnest du „Schaden“, „Ausrüstung“ und „Wie war’s?“ für deine Rückmeldung.\n\n" +
      "**Ton:** Geräusche und Musik stellst du getrennt ein: auf dem Startbildschirm über das Lautsprecher-Symbol oder im Pausenmenü. Der Lautsprecher davor schaltet sie einzeln stumm. Die Musik wechselt mit dem Ort und wird voller, je weiter die Welle ist. In den letzten 10 Sekunden zieht sie an, eine Uhr tickt, und ab 5 zählt eine Glocke mit großen Zahlen herunter. Wird dein Leben knapp, klingt sie dumpf, und du hörst einen Herzschlag.\n\n" +
      "**Figuren:** Jede hat ihre Besonderheit. Köchin **Hilde** hält viel aus, und besiegte Gegner lassen manchmal heilende Suppe fallen. Rennfahrerin **Rosi** rammt Gegner, wenn sie länger geradeaus läuft. Kartenhai **Gerda** lässt am Küchentisch nach jeder Welle einmal gratis neu auftischen, dafür schwankt ihr Schaden stark. **Erle** stößt mit seinem Bass alle paar Sekunden alle Gegner um sich herum weg, seine Waffen reichen dafür weniger weit. **Siltstorm** friert mit seinem Programm Gegner in der Nähe kurz ein, aber etwa jedes vierte Mal tut es gar nichts. Er greift langsamer an, und Endgegner sind immun. **Kleinholz** zimmert kleine Geschütze und trifft selbst schwächer. Erle bekommst du für deinen ersten Sieg in „Old Masters Origins“, Siltstorm für Welle 12 im Endlos-Modus und Kleinholz für Siege mit allen sechs Startwaffen.\n\n" +
      "**Endlos-Modus:** Er öffnet sich nach deinem ersten Sieg in „Old Masters Origins“. Orte, Gegner und Endgegner aus allen Kampagnen kommen wild durcheinander, jede Welle spielt woanders, und alle fünf Wellen wartet ein Endgegner. Nach Welle 10 werden die Gegner mit jeder Welle deutlich stärker. Die Schwierigkeit ist für alle gleich.\n\n" +
      "**Rangliste:** Du öffnest sie auf dem Startbildschirm oder direkt aus der Games-Übersicht. Hier zählen nur Läufe im Endlos-Modus. Es gibt eine Liste für den laufenden Monat und eine für alle Zeiten, jeweils mit deinem besten Lauf. **Belohnungen gibt es ab Januar 2027:** Am Monatsende bekommen Platz 1 bis 10 zwischen 10 und 1 Rang-Punkte, Platz 1 bis 3 dazu 150, 100 und 50 Münzen. Alle mit mindestens einem Endlos-Lauf im Monat bekommen 20 Münzen. Dein Stand gehört zu deinem Konto und ist auf allen Geräten gleich.",
    steps: [
      "Kampagne, Endlos oder Wochenlauf wählen, dazu Figur und Startwaffe, und den Lauf starten",
      "Laufen mit WASD, Pfeiltasten oder Controller, am Handy mit dem Finger ziehen. Mit dem Controller bedienst du auch alle Menüs: Auf den wichtigen Knöpfen steht die passende Taste, der rechte Stick scrollt",
      "Münzen einsammeln und zwischen den Wellen am Küchentisch Waffen und Gegenstände kaufen",
      "Zwei gleiche Waffen zu einer stärkeren verschmelzen",
      "Nach dem Lauf antippen, was dir gefallen hat und was nicht",
    ],
  },
  {
    slug: "quests", kind: "feature", area: "games", title: "Quests", icon: "CheckSquare",
    image: "/funktionen/quests.webp",
    summary: "Jede Woche fünf Aufgaben für Münzen, dazu ein gemeinsames Ziel im Monat.",
    href: "/quests", routes: ["/quests"], membersOnly: true,
    body:
      "Jeden Montag gibt es fünf neue Quests aus Events, Community, Spielen und Discord. **Drei davon reichen** für den Wochenbonus, du suchst dir also aus, was zu dir passt. " +
      "Zu jeder Quest steht, wie sie zählt und wo du sie erledigen kannst.\n\n" +
      "**Überraschungsquest:** Eine der fünf bleibt bis Mittwoch verdeckt und bringt doppelte Münzen. Gezählt wird sie von Anfang an.\n\n" +
      "**Events am Wochenende** zählen für die Woche, in der sie stattfinden, auch wenn das Ergebnis erst später eingetragen wird.\n\n" +
      "**Monatsziel:** Ab Januar 2027 arbeitet die ganze Community jeden Monat auf ein gemeinsames Ziel hin. Bei 50, 75 und 100 % bekommen alle Münzen, die mindestens einmal etwas beigetragen haben. " +
      "Ist das Ziel geschafft, stimmt ihr über das nächste ab.",
  },
  {
    slug: "shop", kind: "feature", area: "games", title: "Shop und Glücksrad", icon: "ShoppingBag",
    image: "/funktionen/muenzen.webp",
    summary: "Münzen gegen Profilrahmen, Auren, Titel und mehr tauschen.",
    href: "/shop", routes: ["/shop"], membersOnly: true,
    body: "Im Shop gibst du Münzen für die Optik deines Profils aus: Rahmen, Auren, Hintergründe, Titel und Namensfarben. Einige Artikel schaltest du nur über Erfolge frei. Einmal am Tag drehst du oben das **Glücksrad**. Tippst du einen Artikel an, siehst du ihn an deinem Profil, bevor du kaufst.",
  },

  // ── Streaming ───────────────────────────────────────────────────────────────
  {
    slug: "obs-overlay", kind: "feature", area: "streaming", title: "OBS-Overlay", icon: "Tv2",
    question: "Wie kommt das Overlay in OBS?",
    summary: "Deine OMA-Stats, Events und Alerts live im Stream.",
    href: "/profile/overlay", routes: ["/profile/overlay"], membersOnly: true,
    body:
      "Das Overlay zeigt im Stream, was bei dir und OMA gerade passiert — Rang, laufendes Event, Follower- und Sub-Alerts. " +
      "Die Einstellungen haben drei Bereiche. Unter **Aussehen** wählst du einen Stil (z. B. OMA Glas, Neon, Minimal, Arena, Retro, Brutal, Glitch oder Synthwave). Ein Stil ist ein Komplett-Look: Kacheln, Hintergrund für Pause, Intro, Clips und Outro, Kamera-Rahmen sowie Look und Ton der Alerts passen automatisch dazu. Darunter wählst du unter **Wie anordnen?** eine fertige Anordnung. Im **Feinschliff** änderst du nur, was du anders haben willst – Farben & Schrift, Hintergrund, Kamera-Rahmen oder Alerts –, alles andere folgt weiter dem Stil. Unter **Feinschliff → Alerts** stellst du außerdem alles zu deinen Alerts ein: an/aus, Test-Alerts, Position, Dauer, Lautstärke, Texte je Ereignis und das Follower-Ziel. " +
      "Unter **Aussehen → Automatisch wechseln** bekommt ein Spiel oder eine Eventreihe per Regel automatisch einen anderen Stil – beim Spiel auch ohne Event, sobald deine Twitch-Kategorie passt. Dort legst du auch fest, ob du den Look eines Events übernimmst, nur seine Farben nutzt oder bei deinem Stil bleibst – bei OMA Originals gilt er immer. " +
      "Unter **Szenen** ordnest du je Szene alles an einem Ort: **Im Spiel** (Kacheln für Normal und Turnier, Twitch-Kacheln, Kamera, Namensbanner und Socials), **Pause**, **Kamera** und **Intro · Clips · Outro**. Die **Kamera**-Szene ist für Momente ohne Spiel: deine Kamera groß in einem Rahmen im Stil deines Overlays – nur die Kamera, mit Turnier- bzw. Community-Widgets rechts oder mit deinem Twitch-Chat rechts; darunter Name, Twitch-Infos und Socials. Wer die Kamera mit **Greenscreen** oder virtuell entferntem Hintergrund freistellt, schaltet das je Szene ein – im Spiel und in der Pause unter „Kamera & Name“, in der Kamera-Szene dort. So kannst du im Spiel freigestellt und im Talk mit echtem Hintergrund zu sehen sein. Freigestellt steht im Spiel und in der Pause statt eines Kastens ein leuchtender Boden unter dir; in der Kamera-Szene stehst du im Rahmen vor deinem Hintergrund oder frei im Bild. Pause und Intro/Outro haben feste Plätze: In der Pause steht dein Titel in der Mitte, links und rechts gibt es je einen Platz oben und unten – du wählst nur, welches Widget wo steht; mehrere auf einem Platz wechseln sich ab. In Intro, Clips und Outro schaltest du Titel, Clip-Player mit Clip-Info, Fußzeile und Raid-Tipps an oder aus und legst Texte, Clips und Ton fest. " +
      "Unter **Mehr** findest du gemeinsames Streamen, den Chat für OBS, feste Links je Szene und deine eigenen Clips. Clips aus Spielen ab 18 laufen ohne den Alters-Hinweis von Twitch, sobald du dich einmal neu mit Twitch angemeldet hast. Ob dein Overlay solche Clips zeigt, stellst du unter Szenen bei Intro · Clips · Outro ein. Beim Chat kannst du zusätzlich die Chats anderer Mitglieder einblenden, die gerade live sind – alle oder nur ausgewählte; das gilt auch für die Kamera-Szene mit Chat. " +
      "Du fügst den Link einmal als Browserquelle in OBS ein, danach zeigt die Seite oben nur noch eine Zeile mit dem Verbindungsstatus. In der **Live-Steuerung** schaltest du während des Streams um – mit einer kurzen Blende im Stil deines Overlays. Erscheint eine Szene, fliegen die Kacheln herein, auch wenn du in OBS je Szene eine eigene Quelle nutzt. Abschalten kannst du das unter Aussehen neben dem Leicht-Modus.",
    steps: ["Profil → OBS-Overlay öffnen", "Link als Browserquelle in OBS einfügen (der Assistent hilft)", "Unter Aussehen einen Stil und eine Anordnung wählen", "Unter Szenen festlegen, was im Spiel wo steht und was Pause, Kamera und Intro/Outro zeigen", "Während des Streams über die Live-Steuerung umschalten"],
  },
  {
    slug: "hub-studio", kind: "feature", area: "streaming", title: "OMA Hub Studio", icon: "Monitor",
    summary: "Die Desktop-App für Streamer — mit deinem OMA-Konto verbunden.",
    href: "/profile/overlay/studio", routes: ["/profile/overlay/studio", "/studio"], membersOnly: true, since: "2026-12-01",
    body:
      "OMA Hub Studio ist die Desktop-App zum Streamen: Overlay gestalten, Streamtitel und Spiel ändern, Multichat, Clips einreichen " +
      "und Events direkt aus der App leiten. Du verbindest die App einmal mit deinem Konto unter Profil → OBS-Overlay. Herunterladen kannst du sie im OMA Hub unter Downloads.",
  },
  {
    slug: "zusammen-ansehen", kind: "feature", area: "streaming", title: "Zusammen ansehen", icon: "Radio",
    summary: "Bis zu vier Streams aus der Community nebeneinander.",
    href: "/zusammen", routes: ["/zusammen"],
    body: "Schau mehreren Streamern gleichzeitig zu — etwa allen, die gerade bei einem Event live sind. Streamer teilen dafür einen festen Einladungslink aus ihrer Live-Steuerung.",
  },

  // ── OMA Hub ─────────────────────────────────────────────────────────────────
  {
    slug: "spendenpool", kind: "feature", area: "hub", title: "Spendenpool", icon: "Heart",
    summary: "OMA unterstützen und sehen, wofür das Geld verwendet wird.",
    href: "/hub", routes: ["/hub"],
    body: "Mit einer Spende hilfst du, Server, Preise und die App zu finanzieren. Der Spendenpool zeigt offen, wie viel zusammengekommen ist und wofür es ausgegeben wird. Wer im laufenden Monat unterstützt, wird als Unterstützer angezeigt.",
  },
  {
    slug: "fanshop", kind: "feature", area: "hub", title: "Fanshop", icon: "ShoppingBag",
    summary: "Merch der Community.",
    href: "/hub/fanshop", routes: ["/hub/fanshop"],
    body: "Im Fanshop findest du Merch mit OMA-Design.",
  },
  {
    slug: "downloads", kind: "feature", area: "hub", title: "Downloads", icon: "Download",
    image: "/funktionen/wallpaper.webp",
    summary: "Wallpaper, Setup-Dateien, OMA Hub Studio und das Stream-Deck-Plugin.",
    href: "/hub/downloads", routes: ["/hub/downloads"], since: "2026-12-05",
    body: "Alles zum Herunterladen an einem Ort. Bei Wallpapern wählst du erst das Motiv und dann das Format: 4K, Ultrawide oder fürs Handy.",
  },
  {
    slug: "wallpaper-studio", kind: "feature", area: "hub", title: "Wallpaper-Studio", icon: "Wand2",
    image: "/funktionen/wallpaper.webp",
    summary: "Dein Profilbild und dein Name mitten in einem OMA-Motiv.",
    href: "/hub/wallpaper", routes: ["/hub/wallpaper"], since: "2026-12-05",
    body: "Mach aus deinem Profilbild und deinem Namen ein eigenes Hintergrundbild für Desktop oder Handy, ein Banner für Twitch und Discord oder ein Pausenbild für deinen Stream. Auch dein ganzes Team oder ein gewonnenes Event passt darauf, und zu Zeiten wie Weihnachten oder Halloween gibt es eigene Motive. Du findest das Studio im OMA Hub unter Downloads. Dein Bild bleibt auf deinem Gerät und wird nicht hochgeladen.",
    steps: [
      "Motiv und Farben wählen: Bild und Name sitzen gleich an der passenden Stelle",
      "Aussuchen, wer drauf ist: du, dein Team oder dein Sieg",
      "Bild, Name oder Logo ein- und ausschalten, auf Wunsch mit Rang, Titel, Team und Wanderpokalen",
      "In der Vorschau alles an die richtige Stelle ziehen und an der Ecke größer oder kleiner machen",
      "Form, Rahmen und Schrift anpassen, auch mit Rahmen, Aura und Namensfarbe aus dem Shop",
      "Mit „Auf dem Gerät“ prüfen, ob Uhr, Symbole oder Taskleiste etwas verdecken",
      "Ein Format herunterladen oder mehrere anhaken und zusammen speichern",
    ],
  },

  // ── Profil und App ──────────────────────────────────────────────────────────
  {
    slug: "uebersicht", kind: "feature", area: "profil", title: "Übersicht", icon: "Home",
    summary: "Deine Startseite: was heute ansteht und was gerade passiert.",
    href: "/dashboard", routes: ["/dashboard", "/community"],
    body: "Die Übersicht zeigt dir auf einen Blick deine nächsten Events, offene Aufgaben, neue Ergebnisse und was in der Community los ist. Bist du neu, stehen oben deine „Ersten Schritte“ bis zum ersten Event. Danach verschwinden sie, und du kannst sie auch vorher ausblenden.",
  },
  {
    slug: "profil", kind: "feature", area: "profil", title: "Profil", icon: "User",
    summary: "Dein Auftritt in der Community — mit Stats, Rahmen und Twitch-Verknüpfung.",
    href: "/profile", routes: ["/profile"], membersOnly: true,
    body: "Im Profil stehen deine Events, Rang-Punkte und Medaillen. Unter „Erfolge“ steht dein Trophäenregal: Turnier- und Saisonsiege sind aus Gold und bleiben für immer, Wanderpokale sind aus Kristall und leuchten, solange du sie hältst. Du gestaltest es mit Bio, Banner, Lieblingsspielen und Artikeln aus dem Shop und verknüpfst deinen Twitch-Kanal. Für jedes ausgefüllte Feld gibt es einmalig Münzen.",
  },
  {
    slug: "jahresrueckblick", kind: "feature", area: "profil", title: "Jahresrückblick", icon: "Sparkles",
    image: "/funktionen/rewind.webp",
    summary: "Dein OMA-Jahr als Story zum Teilen.",
    href: "/profile/rueckblick", routes: ["/profile/rueckblick"], membersOnly: true,
    body: "Zum Jahreswechsel fasst der Rückblick dein Jahr bei OMA zusammen — Events, Erfolge, Lieblingsspiele — als Story, die du teilen kannst.",
  },
  {
    slug: "benachrichtigungen", kind: "feature", area: "profil", title: "Benachrichtigungen", icon: "Bell",
    summary: "Erinnerungen und Neuigkeiten in der App, per Push oder Discord.",
    href: "/benachrichtigungen", routes: ["/benachrichtigungen"], membersOnly: true,
    body:
      "Die App erinnert dich an Events, meldet Ergebnisse, Münzen und Antworten auf dein Feedback. Auf der Seite **Benachrichtigungen** " +
      "filterst du nach Thema und siehst alles nach Tagen sortiert. In den **Einstellungen** legst du je Thema fest, ob es in der App, " +
      "per Push oder per Discord kommt, und stellst eine **Ruhezeit** ein, in der dein Handy still bleibt. Gelesene Meldungen verschwinden nach 60 Tagen.",
    steps: ["Profil → Einstellungen öffnen", "Je Thema App, Push oder Discord an- oder abwählen", "Auf Wunsch die Ruhezeit einschalten"],
  },
  {
    slug: "funktionen", kind: "feature", area: "profil", title: "Funktionen und Feedback", icon: "Lightbulb",
    summary: "Diese Seite: Neues, alle Funktionen und dein Feedback dazu.",
    href: "/funktionen", routes: ["/funktionen"], since: "2026-12-17",
    body:
      "Unter **Neu** siehst du Woche für Woche, was sich geändert hat. Tipp eine Zeile an, um mehr zu lesen. Unter **Entdecken** steht alles, was die App kann, " +
      "und unter **In Arbeit** findest du, was als Nächstes kommt. Die Suche findet Funktionen und Neuerungen.\n\n" +
      "**Feedback:** Zu jeder Funktion kannst du **Probleme melden**, " +
      "**Wünsche** äußern, **Fragen** stellen oder einfach **Lob** dalassen. Hast du eine Idee für etwas ganz Neues, wünsch sie dir unter „Neue Funktion“. " +
      "Antwortet das Team oder ändert sich der Status, zum Beispiel auf „Bestätigt“ oder „Geplant“, bekommst du Bescheid. Das gilt auch, wenn du „Ich auch“ geklickt hast.",
  },
];

/** Sammelstelle für Wünsche, die zu keiner bestehenden Funktion passen (kein Eintrag im Katalog) */
export const NEW_FEATURE_SLUG = "neue-funktion";

export const FEATURE_NEW_DAYS = 30;

export function featureBySlug(slug: string): FeatureDef | undefined {
  return FEATURES.find((f) => f.slug === slug);
}

export function featureArea(key: FeatureArea) {
  return FEATURE_AREAS.find((a) => a.key === key)!;
}

/** Bild einer Funktion: eigenes oder das ihres Bereichs */
export function featureImage(f: FeatureDef): string {
  return f.image ?? featureArea(f.area).image;
}

export function isFeedbackTarget(slug: string): boolean {
  return slug === NEW_FEATURE_SLUG || FEATURES.some((f) => f.slug === slug);
}

export function featureTitle(slug: string): string {
  return slug === NEW_FEATURE_SLUG ? "Neue Funktion" : featureBySlug(slug)?.title ?? slug;
}

/** "Neu": seit weniger als FEATURE_NEW_DAYS Tagen da */
export function isFeatureNew(f: FeatureDef, now = Date.now()): boolean {
  if (!f.since) return false;
  const t = Date.parse(`${f.since}T00:00:00Z`);
  return now >= t && now - t < FEATURE_NEW_DAYS * 86_400_000;
}

/** Funktion zu einer Seite — längster passender Pfad gewinnt (/profile/overlay vor /profile) */
export function featureForPath(pathname: string): FeatureDef | undefined {
  let best: { f: FeatureDef; len: number } | undefined;
  for (const f of FEATURES) {
    for (const r of f.routes) {
      if ((pathname === r || pathname.startsWith(`${r}/`)) && (!best || r.length > best.len)) best = { f, len: r.length };
    }
  }
  return best?.f;
}
