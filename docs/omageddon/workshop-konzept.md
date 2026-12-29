# OMAgeddon-Workshop: Konzept

Stand 28.12.2026: vom User bestätigt, Stufe 1 ist gebaut (noch ohne echte Datenbank und Anmeldung getestet). Ziel: neue Kampagnen direkt in der App anlegen, langfristig um Geschichten aus unseren Events nachzuerzählen.

## Kurz gesagt

Machbar, und das Spiel ist gut darauf vorbereitet: Wellen, Räume und Szenen sind schon heute reine Daten, sie stehen nur fest im Code. Empfehlung: klein anfangen, nur Admins, mit geprüften Wellen-Vorlagen statt freier Zahlen. Das Besondere sind die Geschichten, nicht das Einstellen von Gegnerwerten.

## Was man einstellen kann

| Bereich | Stufe 1 | Später |
|---|---|---|
| Grunddaten | Titel, Kurzbeschreibung, Texte nach dem Sieg | Eigenes Titelbild |
| Länge | Kurz (5 Wellen, gut 3 Minuten reine Spielzeit) oder lang (10 Wellen, gut 7 Minuten) | |
| Geschichte | Bis zu 7 Szenen, Figur und Gesichtsausdruck je Zeile, höchstens 150 Zeichen | Mitglieder als Figuren |
| Ort | Je Abschnitt einer der 11 Räume, drei davon nur in Geschichten | |
| Gegner | Je Welle bis zu 4 Arten aus den vorhandenen, dazu „ruhig“, „normal“ oder „voll“ | |
| Endgegner | Kurz: Vollautomat, Küchenwunder oder Holzwurm am Schluss. Lang: einer davon in Welle 5, RABATTO oder der alte Server in Welle 10 | ALLY, sobald Kapitel 2 für alle offen ist |
| Ansagen | Ein Satz vor jeder Welle, Sprecher frei benennbar | |
| Verknüpfung | Echtes Event der App (gebaut 28.12.2026) | |

## Was bewusst nicht geht

- Neue Zeichnungen, Gegnerarten, Räume, Waffen oder Musik. Dafür braucht es weiter eine Änderung am Spiel.
- Eigene Zahlen für Leben, Schaden oder Münzen. Damit wären Kampagnen schnell unfair oder ließen sich ausnutzen.
- Verzweigte Geschichten mit Entscheidungen.
- Der Name ALLY und seine Figur, solange Kapitel 2 geschlossen ist. Der Workshop warnt und veröffentlicht dann nicht.

## Ablauf

1. **Entwurf:** Anlegen aus einer Vorlage und jederzeit speichern. Nur Admins sehen ihn.
2. **Probespielen:** Ganz im Browser, auch ab einer bestimmten Welle und mit einzelnen Szenen. Ein automatischer Testspieler schätzt, ob die Kampagne zu leicht oder zu schwer ist. Beides belastet den Server nicht.
3. **Veröffentlichen:** Admins direkt, ohne Freigabe und ohne vorherigen Sieg. Die Wellen-Vorlagen halten die Kampagne schaffbar, der Testspieler gibt einen Anhaltspunkt. Kampagnen von Mitgliedern brauchen später eine Freigabe, siehe „Echte Mitglieder“.
4. **Ändern:** Der Entwurf ist getrennt vom veröffentlichten Stand. Neu veröffentlichen erzeugt eine neue Fassung, die alte bleibt unverändert, damit laufende Spiele noch zählen.
5. **Zurückziehen:** Jederzeit, die Bestwerte bleiben erhalten.

Mitglieder finden die Kampagnen in einem eigenen Bereich „Geschichten“ neben den Kapiteln. Die Kapitel bleiben die Hauptgeschichte.

## Verknüpfung mit einem echten Event

- Die Kampagne merkt sich ein Event. Auf dessen Seite erscheint „Diese Geschichte spielen“, in der Kampagne ein Link zurück zum Event. Unsichtbare Events lassen sich nicht verknüpfen.
- Der Workshop zeigt beim Schreiben die Fakten daneben: Datum, Spiel, Platzierungen, MVP und beliebte Zitate. Für den Event-Rückblick gibt es das schon (`event-recap.ts`).
- Den Text schreibt weiter ein Mensch. Eine automatische Geschichte würde nach Statistik klingen.

**Gebaut am 28.12.2026** (`story-events.ts`): Die Kennung des Events steht in der Kampagne und wird mit ihr veröffentlicht. Verknüpfen lassen sich nur sichtbare Events, die schon gespielt sind. Wird ein Event später ausgeblendet, verschwindet der Link von selbst, die Geschichte bleibt spielbar.

## Statistik

**Gebaut am 28.12.2026** (`story-stats.ts`): Die Übersicht im Workshop zeigt je Kampagne, wie viele Mitglieder sie gespielt und geschafft haben, die höchste geschaffte Stufe und in welcher Welle ohne Sieg meist Schluss war. Grundlage sind die gespeicherten Bestwerte. Abgebrochene Läufe und Probeläufe fehlen, Läufe von Admins zählen mit, und wie oft jemand gespielt hat, wird nicht gespeichert.

## Eigene Räume und Gegner

**Gebaut am 29.12.2026** (`STORY_ROOMS` und `STORY_KINDS` in `data.ts`, Zeichnungen in `lan.ts`, Tests in `lan.test.ts`):

| Raum | Besonderheit |
|---|---|
| LAN-Keller | Stromausfall nach 9 Sekunden, dann alle 13 Sekunden für gut 4 Sekunden, vorher flackert das Licht |
| Bolzplatz | Großer Ball überrollt Gegner; Münzen für höchstens drei Tore je Welle |
| Kleinholz’ Schreinerei | Zwei Förderbänder in entgegengesetzte Richtung |

| Gegner | ab Welle | Angriff |
|---|---|---|
| Camper | 3 | Nur verwundbar, wenn er aus dem Zelt schaut; zielt sichtbar, dann ein Schuss |
| Offenes Mikro | 4 | Schallring mit grün markierter Lücke |
| Kabelsalat | 5 | Zwei Stecker, das Kabel dazwischen steht unter Strom |
| Update | 5 | Bei 100 % werden Gegner in der Nähe auf Dauer stärker |

Sie bleiben aus Endlos-Modus und Wochenlauf heraus, sonst ändert sich die laufende Rangliste. Wenn sie dort mitspielen sollen, dann zu einem Monatswechsel. Im Kodex fehlen sie, weil Geschichten dort nichts freischalten; die Werkstatt erklärt sie beim Auswählen.

Gemessen mit dem Testspieler: Räume 77 bis 84 % Siege (Wohnzimmer 72 %, Garten 80 %), neue Gegner 69 bis 72 % (vorhandene 69 bis 74 %). Das Offene Mikro trifft ihn am häufigsten, die Lücke wurde danach verbreitert.

**Endgegner, gebaut am 29.12.2026** (vom User aus vier Ideen gewählt; Zeichnungen in `bosses.ts`, Tests in `story-bosses.test.ts`):

| Endgegner | Welle | Ablauf |
|---|---|---|
| Der Holzwurm | 5 | Taucht ab, ein Hügel aus Sägespänen verrät ihn, dann bricht er hervor. Kopf voller Schaden, Körper 30 %. Unter 45 % Leben zwei Würmer mit gemeinsamem Leben |
| Der alte Server | 10 | Echo läuft den Weg der Figur nach. Unter 68 % Rücksprung an eine frühere Stelle, unter 36 % fallen Bodenfelder nach Warnung aus |

Gemessen mit dem Testspieler, besiegt auf Stufe 1 und 4: Holzwurm 89 und 65 % (Vollautomat 92 und 65 %, Küchenwunder 85 und 65 %), alter Server 93 und 69 % (RABATTO 92 und 74 %). Nicht gebaut: Rasenmäher und Kuckucksuhr.

## Echte Mitglieder

**Entscheidung des Users (28.12.2026):** Später dürfen alle Kampagnen bauen. Kommen darin Helden vor, die auf echten Usern basieren (zurzeit Erle, Kleinholz und Siltstorm, weitere folgen), geht die Kampagne zuerst an diese User und wird erst nach ihrer Bestätigung freigeschaltet. Admins dürfen die Freigabe ebenfalls geben, damit niemand lange auf inaktive User warten muss. Kampagnen von Admins brauchen keine Freigabe.

Vorschlag: Mitglieder kommen erst ab Stufe 2 mit Namen vor, und nur mit Zustimmung in der App. Sie sehen vorher ihre Zeilen, können ablehnen und später widerrufen. Ändert sich ihr Text, wird neu gefragt. Dargestellt werden sie mit Profilbild, nicht mit erfundener Zeichnung. Nach Widerruf oder Kontolöschung steht dort „Ein Mitglied“. In Stufe 1 gibt es nur vorhandene Figuren und den Erzähler. Erle und Kleinholz sind auch echte Personen, ihnen neue Sätze also nur nach Absprache geben.

## Was heute fest verdrahtet ist

| Heute | Stelle | Was passieren muss |
|---|---|---|
| Kennungen als fester Typ `"haus" \| "kaffeefahrt"` | `data.ts`, rund 15 weitere Dateien | Eigene Kennungen für Workshop-Kampagnen, die Kapitel bleiben im Code |
| Engine holt die Kampagne selbst aus `SCENARIOS` | `engine.ts:362` | Kampagne wird übergeben |
| Szenen | `story.ts`, `Story.tsx` | Szenen aus den Kampagnendaten; Namen, Ort und Gruppenbild nicht mehr aus der Kennung ableiten |
| Endgegner-Leben für eine feste Welle ausgelegt | `ENEMIES`, `addEnemy` | Große Endgegner nur in Welle 10 erlauben |
| Hilfe im Finale auf Stufe 5 | nur bei RABATTO und ALLY | Kurze Kampagnen bekommen einen passenden Text für Stufe 5 |
| Fortschritt nimmt nur bekannte Kennungen an | `parseProgress` | Eigener Platz für Workshop-Siege |
| Freischaltungen | `UNLOCKS` | Bleiben an den Kapiteln |
| Endlos-Modus und Wochenlauf | `SCENARIO_IDS` | Workshop bleibt draußen, sonst ändert sich die laufende Rangliste |
| Bilder werden je Kennung geladen | `renderer.ts:85` | Alle Gegnerbilder laden |
| Gründer im Raum | `friends.ts` | An- und abschaltbar |

Der offene Lauf passt in die vorhandene Spalte `runScenario` (Kennung und Fassung). `GAME_VERSION` steigt durch neue Kampagnen nicht. Ändern sich später Spielwerte, gelten sie auch für alte Kampagnen. Dann sollte der Testspieler sie neu einschätzen.

## Datenbank (zwei neue Tabellen, nichts Bestehendes ändert sich)

- **OmageddonCampaign:** Titel, Status, Entwurf, aktuelle Fassung, Ersteller, später das Event.
- **OmageddonCampaignVersion:** Kampagne, Fassungsnummer, Daten. Wird nie überschrieben.

Eine Kampagne braucht geschätzt 5 bis 10 KB. Die Liste der veröffentlichten Kampagnen wird zwischengespeichert, der Inhalt erst beim Auswählen geladen.

## Schutz und Grenzen

Der Server prüft jeden Entwurf beim Speichern und Veröffentlichen: nur bekannte Räume, Gegner und Figuren, 5 oder 10 Wellen, höchstens 7 Szenen mit je 8 Zeilen, feste Textlängen und Gesamtgröße. Dauer und Gegnermenge kommen aus den Vorlagen, nie vom Browser. Die Engine erlaubt ohnehin höchstens 200 Gegner gleichzeitig.

## Gemessen

Lokal mit dem automatischen Testspieler, Altmeisterin mit Stricknadeln, 40 Läufe je Zeile. Das ist eine grobe Richtung, kein fertiges Balancing.

| Versuch | Ergebnis |
|---|---|
| Kurze Kampagne (erste 5 Wellen aus Kapitel 1) | Stufe 1: 37 von 40 gewonnen, Stufe 3: 33, Stufe 5: 24. Dauer auf Stufe 1 gut 3 Minuten |
| RABATTO schon in Welle 5 | 12 von 40 überstanden, nie besiegt: deshalb feste Plätze für Endgegner |
| Vierfache Gegnermenge | In 3 von 3 Läufen schon in Welle 1 verloren: deshalb keine freien Zahlen |
| Nachspielen eines normalen Laufs mit 10 Wellen | 46 bis 91 ms auf diesem Rechner |

## Ausbaustufen

| Stufe | Inhalt | Aufwand | Nutzen | Risiko |
|---|---|---|---|---|
| 1 | Workshop für Admins: Grunddaten, Szenen, Wellen aus Vorlagen, Probespielen, Veröffentlichen, Bereich „Geschichten“ | groß | hoch | mittel: Umbau an der Prüfung der Läufe, durch Tests gut absicherbar |
| 2 | Event verknüpfen (gebaut), Mitglieder mit Zustimmung | mittel | hoch, hier liegt das eigentliche Ziel | mittel: Persönlichkeitsrechte |
| 3 | Workshop für alle öffnen, Freigabe durch die dargestellten User oder Admins | mittel | offen | hoch: Moderation und Pflege |
| 4 | Neue Räume und Gegner (erste gebaut), Figuren und Endgegner als Bausteine | je Stück klein bis mittel | mittel | gering |

**Empfehlung:** Stufe 1 bauen, damit eine echte kurze Geschichte erzählen und sehen, ob Mitglieder sie spielen. Danach Stufe 2. Stufe 3 ist vom User fest vorgesehen.

**Ehrliche Einschätzung:** Der Engpass wird nicht die Technik, sondern das Schreiben guter Szenen. Außerdem ähneln sich die Kampagnen spielerisch, weil Räume und Gegner dieselben bleiben. Kurze Kampagnen mit starker Geschichte passen deshalb besser als viele lange.

## Entscheidungen (User, 28.12.2026)

1. **Wer darf?** Erstmal nur Admins, später alle.
2. **Was zählt?** Nur eigene Stufen und der eigene Bestwert je Kampagne. Keine Rangliste, keine Münzen, keine Community-Ziele, keine Freischaltungen, auch keine besiegten Gegner. Freischaltungen stellen nur Admins ein, nie über den Workshop.
3. **Freigabe:** Admin-Kampagnen direkt, andere siehe „Echte Mitglieder“.
4. **Zwei neue Tabellen:** ja.
5. **User-Figuren:** Admins dürfen die Beschreibungen der Figuren anpassen, die auf echten Usern basieren (gebaut, `/games/omageddon/workshop/figuren`). Name, Besonderheit und Werte bleiben fest. Neue User-Figuren bekommen in `data.ts` das Kennzeichen `user`, dann erscheinen sie dort von selbst.

Von Claude gesetzt, noch nicht bestätigt: Mitglieder spielen Geschichten erst nach ihrem ersten Sieg in Kapitel 1.
