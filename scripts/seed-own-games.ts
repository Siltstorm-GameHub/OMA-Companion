/**
 * Trägt OMA Blocks und OMAgeddon in die Spieleliste ein (lib/games/own-games.ts). Läuft im Build nach db-push,
 * wie dieser nur im Production-Build oder mit DB_PUSH=1. Ein Fehler hält den Build nicht auf: Der tägliche
 * Abgleich (cron/game-list-sync) holt es nach.
 */
import { prisma } from "@/lib/prisma";
import { ensureOwnGames } from "@/lib/games/own-games-server";

async function main() {
  if (process.env.VERCEL_ENV !== "production" && process.env.DB_PUSH !== "1") {
    console.log("[own-games] übersprungen (kein Production-Build)");
    return;
  }
  const { created, completed } = await ensureOwnGames();
  console.log(`[own-games] ${created} angelegt, ${completed} ergänzt.`);
}

main()
  .catch(err => console.error("[own-games] Eintragen fehlgeschlagen", err))
  .finally(() => prisma.$disconnect());
