import { toast } from "sonner";
import type { GameMatchInfo } from "@/lib/games/matches";
import { othersLabel, type SwipeStatus } from "@/lib/games/swipe";

/** Eigene Wahl zu einem Spiel speichern (null = zurücknehmen); meldet Fehler und neue Matches selbst */
export async function saveChoice(slug: string, status: SwipeStatus | null): Promise<boolean> {
  try {
    const res = await fetch(`/api/games/${encodeURIComponent(slug)}/reaction`, {
      method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error ?? "Speichern fehlgeschlagen");
    const match = data.match as GameMatchInfo | null | undefined;
    if (match?.isNew) toast.success(`Match: ${othersLabel(match)} ${match.count > 2 ? "sind" : "ist"} auch am Start!`);
    return true;
  } catch (err) {
    toast.error(err instanceof Error ? err.message : "Speichern fehlgeschlagen");
    return false;
  }
}
