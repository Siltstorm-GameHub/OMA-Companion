// Darf ALLY im Stream-Overlay dieses Mitglieds auftreten? Erst nach dem Community-Ziel (Stufe "echt" in
// lib/omageddon/ally-stage.ts), Admins dürfen vorher testen. Server-only.

import { cachedInMemory } from "./memory-cache";
import { cachedCommunityUnlocks } from "./game-goals/service";
import { allyStage } from "./omageddon/ally-stage";
import { prisma } from "./prisma";

export async function allyInStreams(userId: string): Promise<boolean> {
  if (allyStage(await cachedCommunityUnlocks()) === "echt") return true;
  return cachedInMemory(`ally-tester:${userId}`, 300_000, async () =>
    (await prisma.user.findUnique({ where: { id: userId }, select: { role: true } }))?.role === "admin");
}
