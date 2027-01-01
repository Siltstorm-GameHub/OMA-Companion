import { prisma } from "@/lib/prisma";

/**
 * Ist die Live-Steuerung gerade irgendwo offen (Handy, zweiter PC)? Nur dann fragt OMA Hub Studio in kurzen Abständen nach
 * Befehlen, sonst selten. Gemerkt wird das neben den Lebenszeichen der Overlay-Quellen.
 */
export const CONTROL_PRESENCE = "control";
/** Die Steuerung meldet sich alle paar Sekunden, solange sie zu sehen ist; geschrieben wird höchstens so oft. */
const WRITE_MS = 10_000;
/** So lange nach dem letzten Lebenszeichen gilt sie noch als offen. */
const OPEN_MS = 30_000;

const written = new Map<string, number>();

export async function markControlOpen(userId: string) {
  const now = Date.now();
  if (now - (written.get(userId) ?? 0) < WRITE_MS) return;
  written.set(userId, now);
  const key = { userId, scene: CONTROL_PRESENCE };
  await prisma.overlayPresence.upsert({
    where: { userId_scene: key }, create: { ...key, isObs: false, lastSeenAt: new Date(now) }, update: { lastSeenAt: new Date(now) },
  }).catch(() => {});
}

export async function isControlOpen(userId: string): Promise<boolean> {
  const row = await prisma.overlayPresence.findUnique({
    where: { userId_scene: { userId, scene: CONTROL_PRESENCE } }, select: { lastSeenAt: true },
  }).catch(() => null);
  return !!row && Date.now() - row.lastSeenAt.getTime() < OPEN_MS;
}
