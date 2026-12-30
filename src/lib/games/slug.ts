/**
 * Namens-Normalisierung der Spieleliste — client-sicher.
 *
 * `gameNameKey` erkennt Dubletten ("Counter-Strike 2" = "counter strike 2" = "Counter‑Strike™ 2"),
 * lässt Jahreszahlen/Nummern aber stehen, damit "FIFA 23" und "FIFA 24" verschiedene Spiele bleiben.
 * `gameSlug` baut daraus die URL (/spiele/counter-strike-2).
 */

const UMLAUTS: Record<string, string> = { ä: "ae", ö: "oe", ü: "ue", ß: "ss" };

function baseNormalize(name: string): string {
  return name
    .toLowerCase()
    .replace(/[äöüß]/g, ch => UMLAUTS[ch])
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "") // Akzente (é → e)
    .replace(/[™®©]/g, "")
    .replace(/&/g, " and ");
}

export function gameNameKey(name: string): string {
  return baseNormalize(name).replace(/[^a-z0-9]+/g, "");
}

// Vorsätze, die im Alltag meist weggelassen werden ("Tom Clancy's Rainbow Six Siege" = "Rainbow Six Siege")
const GAME_KEY_PREFIXES = ["tomclancys", "sidmeiers"];

/** Schlüssel ohne bekannte Vorsätze (Eingabe: gameNameKey). */
export function gameCoreKey(key: string): string {
  for (const p of GAME_KEY_PREFIXES) if (key.startsWith(p) && key.length > p.length + 3) return key.slice(p.length);
  return key;
}

/**
 * Dasselbe Spiel unter anderem Namen? (Eingaben: gameNameKey)
 * Gleich ohne Vorsatz, oder ein Name steckt im anderen und der Rest ist ein kurzer Zusatz ohne Ziffern
 * ("Rainbow Six Siege" ~ "Tom Clancy's Rainbow Six Siege X"). Mit Ziffern bleiben es verschiedene Spiele
 * ("Battlefield" ≠ "Battlefield 2042", "FIFA 23" ≠ "FIFA 24").
 */
export function gameKeysMatch(a: string, b: string): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  const ca = gameCoreKey(a);
  const cb = gameCoreKey(b);
  if (ca === cb) return true;
  const [s, l] = ca.length <= cb.length ? [ca, cb] : [cb, ca];
  if (s.length < 8 || !l.includes(s)) return false;
  const rest = l.replace(s, "");
  return rest.length <= 6 && !/\d/.test(rest);
}

/** Pfade unter /spiele, die keine Spiel-Slugs sein dürfen */
export const RESERVED_GAME_SLUGS = new Set(["finde", "neu", "gruppe", "verwalten"]);

export function gameSlug(name: string): string {
  const slug = baseNormalize(name)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
  return slug || "spiel";
}

/** Erster freier Slug: name, name-2, name-3 … (taken = bereits vergebene Slugs) */
export function uniqueGameSlug(name: string, isTaken: (slug: string) => boolean): string {
  const base = gameSlug(name);
  let candidate = base;
  for (let i = 2; RESERVED_GAME_SLUGS.has(candidate) || isTaken(candidate); i++) {
    candidate = `${base}-${i}`;
  }
  return candidate;
}
