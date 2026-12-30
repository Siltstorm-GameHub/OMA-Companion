<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Änderungsprotokoll und Funktionen-Seite (/funktionen)

Die Seite „Funktionen“ ersetzt die Roadmap und wird aus dem Code gefüllt. Bei **jeder Änderung, die User sehen oder merken** (neue Funktion, Verbesserung, behobener Fehler), gehört zur selben Änderung:

1. **Eintrag in `src/lib/funktionen/changelog.ts`** — oben anfügen (neueste zuerst):
   - `date`: heutiges Datum (YYYY-MM-DD), `feature`: Slug aus `catalog.ts` (oder `"allgemein"`), `kind`: `"neu"` | `"update"` | `"fix"`.
   - `title`: Kurztitel mit wenigen Worten, höchstens 60 Zeichen, ohne den Namen der Funktion (der steht daneben). In der Liste ist erst nur er zu sehen, `text` erscheint beim Antippen.
   - `highlight: true` nur bei wirklich Großem, höchstens drei je Woche (Montag bis Sonntag): Der Eintrag steht dann mit Bild ganz oben. Das Bild kommt von der Funktion oder ihrem Bereich, ein eigenes geht über `image` (Datei unter `public/`, 1200×520 passt).
   - `text`: ein, zwei Sätze für Mitglieder auf Deutsch — was sich für sie ändert, nicht wie es gebaut ist. Keine Dateinamen, keine Technik.
   - `details` nur, wenn es wirklich mehr zu erklären gibt.
   - `fixes: [42]`, wenn die Änderung Feedback-Meldungen erledigt (Nummer aus „#42“). Nach dem Deploy stehen sie automatisch auf „Behoben“/„Umgesetzt“, und alle Beteiligten werden benachrichtigt. Nur eintragen, wenn die Meldung wirklich erledigt ist.
2. **Katalog aktuell halten (`src/lib/funktionen/catalog.ts`)** — neue Funktion: Eintrag mit `since` (heute) anlegen; geänderte Bedienung: `body`/`steps` anpassen (Absätze in `body`, die mit `**Überschrift:**` beginnen, werden auf der Detailseite aufklappbare Abschnitte); neue Seiten: `routes` ergänzen (der Feedback-Knopf erkennt die Funktion daran). Ändern sich Punkte-, Münz- oder Ansehensregeln, die Erklärungen `rang-punkte`, `muenzen` und `ansehen` mitziehen.

Reine Technik ohne sichtbare Wirkung (Refactoring, Tests, Admin-Interna) bekommt keinen Eintrag. `npm test` prüft Slugs, Datumsangaben und Reihenfolge (`catalog.test.ts`) und schlägt fehl, wenn eine Seite unter `src/app/(app)/(dashboard)` (außer Admin) zu keiner Funktion gehört (`routes-coverage.test.ts`) — dann `routes` ergänzen; nur reine Weiterleitungen und Hilfsseiten kommen dort in `IGNORE`.
