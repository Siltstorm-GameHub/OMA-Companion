import { prisma } from "@/lib/prisma";

/**
 * Prüft, ob ein Eintrag als Haupteintrag (Motiv) für ein weiteres Format taugen kann.
 * Nur eine Ebene: der Haupteintrag darf selbst kein Format eines anderen sein, und ein Eintrag,
 * der schon eigene Formate hat, kann nicht unter ein anderes Motiv gehängt werden.
 * Gibt die Kategorie des Motivs zurück (das Format übernimmt sie) oder eine Fehlermeldung.
 */
export async function checkVariantParent(parentId: string, selfId?: string): Promise<{ category: string } | { error: string }> {
  if (selfId && parentId === selfId) return { error: "Ein Eintrag kann kein Format von sich selbst sein" };
  const parent = await prisma.hubDownload.findUnique({ where: { id: parentId }, select: { variantOfId: true, category: true, mimeType: true } });
  if (!parent) return { error: "Motiv nicht gefunden" };
  if (parent.variantOfId) return { error: "Das gewählte Motiv ist selbst nur ein Format" };
  if (!parent.mimeType.startsWith("image/")) return { error: "Formate gibt es nur für Bilder" };
  if (selfId && (await prisma.hubDownload.count({ where: { variantOfId: selfId } })) > 0) {
    return { error: "Dieser Eintrag hat selbst weitere Formate" };
  }
  return { category: parent.category };
}
