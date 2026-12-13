/**
 * Spiel-Vorschläge aus der Desktop-App "OMA Hub Studio" → Spieleliste (/spiele).
 *
 * Legt ein Mitglied in der App ein eigenes Spiel an (z. B. ein Konsolenspiel über die Capture Card), kann es
 * das Spiel mit einem Klick vorschlagen: POST /api/studio/games { name, steamAppId?, aliases? }.
 * Es gelten dieselben Regeln wie beim Hinzufügen auf der Webseite (createGame): Mit Steam-ID holt der Server
 * Name und Cover selbst bei Steam und das Spiel ist sofort sichtbar, ohne Steam-ID wartet es als PENDING auf
 * die Freigabe durch das Team. Tageslimit und Dubletten-Prüfung greifen wie gewohnt.
 *
 * Reine Regeln ohne Datenbank, damit sie testbar bleiben.
 */

export const STUDIO_GAME_MAX_ALIASES = 10;

export type StudioGameSuggestion = { name: string; steamAppId: number | null; aliases: string[] };

const clean = (v: unknown, max: number) =>
  typeof v === "string" ? v.replace(/[\u0000-\u001f]/g, "").replace(/\s+/g, " ").trim().slice(0, max) : "";

export function parseStudioGameSuggestion(raw: unknown):
  { ok: true; value: StudioGameSuggestion } | { ok: false; error: string } {
  const b = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const name = clean(b.name, 120);
  if (name.length < 2) return { ok: false, error: "Bitte gib einen Spielnamen an." };
  const id = typeof b.steamAppId === "number" ? b.steamAppId : typeof b.steamAppId === "string" ? Number(b.steamAppId) : NaN;
  const steamAppId = Number.isInteger(id) && id > 0 && id < 1e9 ? id : null;
  const seen = new Set([name.toLowerCase()]);
  const aliases: string[] = [];
  for (const a of Array.isArray(b.aliases) ? b.aliases : []) {
    const s = clean(a, 80);
    if (!s || seen.has(s.toLowerCase())) continue;
    seen.add(s.toLowerCase());
    aliases.push(s);
    if (aliases.length >= STUDIO_GAME_MAX_ALIASES) break;
  }
  return { ok: true, value: { name, steamAppId, aliases } };
}
