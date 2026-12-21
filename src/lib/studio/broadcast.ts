/**
 * Streamtitel und Kategorie (Spiel) aus OMA Hub Studio ändern. Twitch braucht dafür den Twitch-Login
 * des Streamers im Profil mit dem Recht "channel:manage:broadcast" (lib/twitch-broadcaster.ts).
 * Hier nur die reinen Hilfen (Eingaben prüfen, Antworten von Twitch umformen) — testbar ohne Netz.
 */

export const MANAGE_SCOPE = "channel:manage:broadcast";
export const TITLE_MAX = 140; // Grenze bei Twitch

export type BroadcastPatch = { title?: string; gameId?: string };
export type Category = { id: string; name: string; boxArt: string | null };

/** Eingabe der App prüfen: Titel 1–140 Zeichen (ohne Steuerzeichen), Kategorie als Twitch-ID. */
export function parseBroadcastPatch(body: unknown): { patch: BroadcastPatch } | { error: string } {
  if (!body || typeof body !== "object") return { error: "Ungültige Anfrage" };
  const b = body as Record<string, unknown>;
  const patch: BroadcastPatch = {};
  if (b.title !== undefined) {
    if (typeof b.title !== "string") return { error: "Titel fehlt" };
    const title = b.title.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
    if (!title) return { error: "Der Titel darf nicht leer sein" };
    if ([...title].length > TITLE_MAX) return { error: `Höchstens ${TITLE_MAX} Zeichen` };
    patch.title = title;
  }
  if (b.gameId !== undefined) {
    if (typeof b.gameId !== "string" || !/^\d{1,15}$/.test(b.gameId)) return { error: "Unbekannte Kategorie" };
    patch.gameId = b.gameId;
  }
  if (patch.title === undefined && patch.gameId === undefined) return { error: "Nichts zu ändern" };
  return { patch };
}

/** Helix "Search Categories" → Liste mit kleinem Cover (52×72). */
export function mapCategories(data: unknown, max = 8): Category[] {
  const list = Array.isArray((data as { data?: unknown })?.data) ? (data as { data: unknown[] }).data : [];
  const out: Category[] = [];
  for (const raw of list) {
    const c = raw as { id?: unknown; name?: unknown; box_art_url?: unknown };
    if (typeof c.id !== "string" || typeof c.name !== "string") continue;
    const art = typeof c.box_art_url === "string" && c.box_art_url.startsWith("https://")
      ? c.box_art_url.replace(/-\d+x\d+(\.\w+)$/, "-52x72$1").replace("{width}", "52").replace("{height}", "72")
      : null;
    out.push({ id: c.id, name: c.name, boxArt: art });
    if (out.length >= max) break;
  }
  return out;
}

/** Suchbegriff säubern (Twitch lehnt leere Suchen ab). */
export function cleanQuery(q: unknown): string {
  return typeof q === "string" ? q.replace(/[\u0000-\u001f]/g, "").trim().slice(0, 80) : "";
}
