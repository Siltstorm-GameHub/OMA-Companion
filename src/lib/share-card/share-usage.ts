/** Auswertung der geteilten Bildkarten für Social Media → Geteilte Karten: welche Art und welche Folien gut ankommen. */
import { SHARE_VARIANTS, type ShareVariant } from "./kinds";

export interface ShareUsageRow { variant: string | null; pages: string | null }

const PAGE_LABELS: Record<string, string> = {
  haupt: "Hauptkarte", infos: "Auf einen Blick", dabei: "Wer dabei ist", rangliste: "Rangliste", verlauf: "Verlauf", zahlen: "Zahlen",
  bestwerte: "Bestwerte", ich: "Meine Bilanz", momente: "Meine Höhepunkte", umfrage: "Umfrage", sieger: "Termin-Sieger", termine: "Nächste Termine",
};

export function shareUsage(rows: ShareUsageRow[]): { variants: { key: ShareVariant; count: number }[]; pages: { label: string; count: number }[] } {
  const variants = new Map<string, number>();
  const pages = new Map<string, number>();
  for (const r of rows) {
    if (!r.variant) continue; // vor der genaueren Zählung geteilt
    variants.set(r.variant, (variants.get(r.variant) ?? 0) + 1);
    for (const p of new Set(r.pages?.split(",") ?? [])) if (PAGE_LABELS[p]) pages.set(p, (pages.get(p) ?? 0) + 1);
  }
  return {
    variants: SHARE_VARIANTS.map(key => ({ key, count: variants.get(key) ?? 0 })),
    pages: [...pages].sort((a, b) => b[1] - a[1]).map(([p, count]) => ({ label: PAGE_LABELS[p], count })),
  };
}
