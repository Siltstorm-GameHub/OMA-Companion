// OMA Blocks — Adresse des Versus-Servers (nur serverseitig lesen, der Browser bekommt sie von der API)
import { BLOCKS_WS_PATH } from "./protocol";

/** null = Versus ist noch nicht eingerichtet */
export function versusConfig(): { secret: string; url: string } | null {
  const secret = process.env.BLOCKS_MP_SECRET, rawUrl = process.env.NEXT_PUBLIC_BLOCKS_MP_URL;
  if (!secret || !rawUrl) return null;
  // Nur Host angegeben (wss://bot.onrender.com)? Dann den Standard-Pfad des Versus-Servers anhängen.
  try {
    const u = new URL(rawUrl);
    if (u.pathname === "/" || u.pathname === "") u.pathname = BLOCKS_WS_PATH;
    return { secret, url: u.toString() };
  } catch {
    return { secret, url: rawUrl }; // ungültige URL — unverändert durchreichen, der Browser meldet den Fehler
  }
}
