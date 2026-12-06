import { headers } from "next/headers";
import { auth } from "@/auth";
import { getStudioUser } from "./auth";

/**
 * Mitglied für die Overlay-Einstellungen: Website-Login (Session) oder — für den in die Desktop-App
 * eingebetteten Editor (/studio/overlay-editor) — der Geräte-Schlüssel der App. Die App hängt ihn
 * nur an Anfragen an diese Webseite an (eigene Browser-Partition), die Seite selbst sieht ihn nie.
 *
 * Nur in den Routen der Overlay-Einstellungen verwenden (Layouts/Texte/Clips/Alerts speichern,
 * Test-Alerts) — nicht für Konto, Links neu erzeugen oder den Rest der Webseite.
 */
export async function getOverlayEditorUserId(): Promise<string | null> {
  const session = await auth();
  if (session?.user?.id) return session.user.id;
  const user = await getStudioUser(await headers());
  return user?.id ?? null;
}

/** Seite des eingebetteten Editors (ohne Webseiten-Navigation). */
export const STUDIO_OVERLAY_EDITOR_PATH = "/studio/overlay-editor";
