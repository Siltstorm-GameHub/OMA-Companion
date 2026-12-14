import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStudioUser } from "@/lib/studio/auth";
import { hasMinRole } from "@/lib/roles";
import { createGame } from "@/lib/games/service";
import { gameNameKey } from "@/lib/games/slug";
import { parseStudioGameSuggestion } from "@/lib/studio/games";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * POST /api/studio/games — eigenes Spiel aus der App für die Spieleliste vorschlagen (siehe lib/studio/games.ts).
 * Antwort: { slug, status } — APPROVED (mit Steam-ID oder als Moderator) oder PENDING (wartet auf Freigabe).
 */
export async function POST(req: NextRequest) {
  const user = await getStudioUser(req);
  if (!user) return NextResponse.json({ error: "Nicht verbunden" }, { status: 401, headers: NO_STORE });
  const parsed = parseStudioGameSuggestion(await req.json().catch(() => null));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400, headers: NO_STORE });
  const { name, steamAppId, aliases } = parsed.value;

  const result = await createGame(
    { id: user.id, isModerator: hasMinRole(user.role, "moderator") },
    { name, steamAppId: steamAppId ?? undefined },
  );
  if (!result.ok) return NextResponse.json({ error: result.error, slug: result.slug }, { status: result.status, headers: NO_STORE });

  // Schreibweisen aus der App übernehmen – aber keine, die schon ein anderes Spiel als Namen trägt
  if (aliases.length) {
    const game = await prisma.game.findUnique({ where: { slug: result.slug }, select: { id: true, name: true, aliases: true } });
    if (game) {
      const own = new Set([gameNameKey(game.name), ...game.aliases.map(gameNameKey)]);
      const fresh = aliases.filter((a) => !own.has(gameNameKey(a)));
      const taken = new Set((await prisma.game.findMany({
        where: { nameKey: { in: fresh.map(gameNameKey) }, id: { not: game.id } }, select: { nameKey: true },
      })).map((g) => g.nameKey));
      const add = fresh.filter((a) => gameNameKey(a) && !taken.has(gameNameKey(a)));
      if (add.length) await prisma.game.update({ where: { id: game.id }, data: { aliases: [...game.aliases, ...add].slice(0, 20) } });
    }
  }
  return NextResponse.json({ slug: result.slug, status: result.status }, { status: 201, headers: NO_STORE });
}
