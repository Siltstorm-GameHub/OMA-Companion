/**
 * Jede Seite für Mitglieder gehört zu einer Funktion im Katalog (catalog.ts → routes) — sonst schlägt der
 * Test fehl. So bleibt die Funktionen-Seite vollständig, und der Feedback-Knopf erkennt jede Seite.
 * Neue Seite: Pfad bei der passenden Funktion unter `routes` eintragen (oder eine neue Funktion anlegen).
 * Nur reine Weiterleitungen, Admin-Seiten und Hilfsseiten ohne eigene Funktion kommen in IGNORE.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { featureForPath } from "./catalog";

const DASHBOARD_DIR = join(process.cwd(), "src", "app", "(app)", "(dashboard)");

/** Seiten ohne eigene Funktion — mit Grund */
const IGNORE: Record<string, string> = {
  "/feed": "leitet in den Admin-Bereich weiter",
  "/community-board/roadmap": "leitet auf /funktionen weiter",
  "/games": "Übersicht von GameSwipe, Blocks und OMAgeddon (alle eigene Funktionen)",
};

/** Alle Seiten-Pfade unter (dashboard), ohne Admin und ohne Routengruppen "(…)" */
function pagePaths(dir: string, prefix = ""): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (!statSync(full).isDirectory()) {
      if (name === "page.tsx") out.push(prefix || "/");
      continue;
    }
    if (!prefix && name === "admin") continue;
    const seg = /^\(.*\)$/.test(name) ? "" : `/${name}`;
    out.push(...pagePaths(full, prefix + seg));
  }
  return out;
}

test("Jede Mitglieder-Seite gehört zu einer Funktion im Katalog", () => {
  const paths = pagePaths(DASHBOARD_DIR);
  assert.ok(paths.length > 20, "Seiten nicht gefunden — läuft der Test im Projektordner?");
  const missing = paths.filter((p) => !(p in IGNORE) && !featureForPath(p));
  assert.deepEqual(missing, [], `Diese Seiten fehlen im Funktionen-Katalog (catalog.ts → routes): ${missing.join(", ")}`);
});

test("Ausnahmeliste enthält nur Seiten, die es noch gibt", () => {
  const paths = new Set(pagePaths(DASHBOARD_DIR));
  for (const p of Object.keys(IGNORE)) assert.ok(paths.has(p), `${p} gibt es nicht mehr — aus IGNORE entfernen`);
});
